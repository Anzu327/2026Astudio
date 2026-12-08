/**
 * WebGL 2D incompressible fluid solver mapped to an ambient typographic glyph grid.
 * Driven by pointer movement and two low-frequency autonomous flow paths.
 */

export interface FluidBackgroundElements {
  stage: HTMLElement;
  frame: HTMLElement;
  canvas: HTMLCanvasElement;
  grid: HTMLElement;
}

interface GridConfig {
  size: number;
  ratio: number;
  fontScale: number;
  clipCells: boolean;
}

interface FluidConfig {
  grid: GridConfig;
  chars: string;
  brightnessThreshold: number;
  brushSize: number;
  swirl: number;
  inkIn: number;
  inkOut: number;
  flowFade: number;
}

interface GridLayout {
  cellWidth: number;
  cellHeight: number;
  fontSize: number;
  columns: number;
  rows: number;
  offsetX: number;
  width: number;
  height: number;
}

interface Point2D {
  x: number;
  y: number;
}

interface PointerImpulse extends Point2D {
  dx: number;
  dy: number;
}

interface AmbientPath {
  size: number;
  phaseOffset: number;
  speed: number;
}

interface RenderTarget {
  fbo: WebGLFramebuffer;
  texture: WebGLTexture;
  width: number;
  height: number;
  attach: (unit: number) => number;
}

interface PingPongTarget {
  width: number;
  height: number;
  texelSizeX: number;
  texelSizeY: number;
  read: () => RenderTarget;
  write: () => RenderTarget;
  swap: () => void;
  buffers: () => [RenderTarget, RenderTarget];
}

interface ShaderProgram {
  program: WebGLProgram;
  uniforms: Record<string, WebGLUniformLocation | null>;
}

const FLUID_CONFIG: FluidConfig = {
  grid: {
    size: 12,
    ratio: 0.5,
    fontScale: 0.88,
    clipCells: true,
  },
  chars: '*·-zutomayo',
  brightnessThreshold: 0.16,
  brushSize: 37,
  swirl: 26.5,
  inkIn: 0.732,
  inkOut: 0.964,
  flowFade: 0.985,
};

const LAYOUT_METRICS = {
  desktopBreakpoint: 768,
  mobileSafeZone: 32,
  mobileWideBreakpoint: 640,
  mobileWideSafeZone: 56,
  mobileContainerStep: 60,
  unitsPerEm: 1000,
  defaultAdvance: 606,
};

const SOLVER_CONFIG = {
  ambientEnabled: true,
  pressureIterations: 30,
  fixedStep: 1 / 60,
  maxSubsteps: 6,
};

const AMBIENT_PATHS: readonly AmbientPath[] = [
  { size: 1, phaseOffset: 0, speed: 5e-4 },
  { size: 1.4, phaseOffset: 5, speed: 15e-5 },
];

const VERTEX_SHADER_SRC = `
precision highp float;
attribute vec2 aPosition;
varying vec2 vUv, vL, vR, vT, vB;
uniform vec2 uTexelSize;

void main() {
  vUv = aPosition * 0.5 + 0.5;
  vL = vUv - vec2(uTexelSize.x, 0.0);
  vR = vUv + vec2(uTexelSize.x, 0.0);
  vT = vUv + vec2(0.0, uTexelSize.y);
  vB = vUv - vec2(0.0, uTexelSize.y);
  gl_Position = vec4(aPosition, 0.0, 1.0);
}
`;

const BILERP_HELPER = `
vec4 sampleBilinear(sampler2D tex, vec2 uv, vec2 texel) {
  vec2 st = uv / texel - 0.5;
  vec2 cell = floor(st);
  vec2 frac = fract(st);
  vec4 a = texture2D(tex, (cell + vec2(0.5, 0.5)) * texel);
  vec4 b = texture2D(tex, (cell + vec2(1.5, 0.5)) * texel);
  vec4 c = texture2D(tex, (cell + vec2(0.5, 1.5)) * texel);
  vec4 d = texture2D(tex, (cell + vec2(1.5, 1.5)) * texel);
  return mix(mix(a, b, frac.x), mix(c, d, frac.x), frac.y);
}
`;

const ADVECTION_LINEAR_SHADER_SRC = `
precision highp float;
precision highp sampler2D;
varying vec2 vUv;
uniform sampler2D uVelocity;
uniform sampler2D uSource;
uniform vec2 uTexelSize;
uniform float uDt;
uniform float uDissipation;

void main() {
  vec2 backtraced = vUv - uDt * texture2D(uVelocity, vUv).xy * uTexelSize;
  gl_FragColor = uDissipation * texture2D(uSource, backtraced);
}
`;

const ADVECTION_SHADER_SRC = `
precision highp float;
precision highp sampler2D;
varying vec2 vUv;
uniform sampler2D uVelocity;
uniform sampler2D uSource;
uniform vec2 uTexelSize;
uniform vec2 uOutputTexel;
uniform float uDt;
uniform float uDissipation;
${BILERP_HELPER}

void main() {
  vec2 backtraced = vUv - uDt * sampleBilinear(uVelocity, vUv, uTexelSize).xy * uTexelSize;
  gl_FragColor = uDissipation * sampleBilinear(uSource, backtraced, uOutputTexel);
}
`;

const DIVERGENCE_SHADER_SRC = `
precision highp float;
precision highp sampler2D;
varying highp vec2 vUv, vL, vR, vT, vB;
uniform sampler2D uVelocity;

void main() {
  float L = texture2D(uVelocity, vL).x;
  float R = texture2D(uVelocity, vR).x;
  float T = texture2D(uVelocity, vT).y;
  float B = texture2D(uVelocity, vB).y;
  gl_FragColor = vec4(0.5 * (R - L + T - B), 0.0, 0.0, 1.0);
}
`;

const PRESSURE_SHADER_SRC = `
precision highp float;
precision highp sampler2D;
varying highp vec2 vUv, vL, vR, vT, vB;
uniform sampler2D uPressure;
uniform sampler2D uDivergence;

void main() {
  float L = texture2D(uPressure, vL).x;
  float R = texture2D(uPressure, vR).x;
  float T = texture2D(uPressure, vT).x;
  float B = texture2D(uPressure, vB).x;
  float div = texture2D(uDivergence, vUv).x;
  gl_FragColor = vec4((L + R + B + T - div) * 0.25, 0.0, 0.0, 1.0);
}
`;

const GRADIENT_SUBTRACT_SHADER_SRC = `
precision highp float;
precision highp sampler2D;
varying highp vec2 vUv, vL, vR, vT, vB;
uniform sampler2D uPressure;
uniform sampler2D uVelocity;

void main() {
  float L = texture2D(uPressure, vL).x;
  float R = texture2D(uPressure, vR).x;
  float T = texture2D(uPressure, vT).x;
  float B = texture2D(uPressure, vB).x;
  vec2 vel = texture2D(uVelocity, vUv).xy;
  vel -= vec2(R - L, T - B);
  gl_FragColor = vec4(vel, 0.0, 1.0);
}
`;

const SPLAT_SHADER_SRC = `
precision highp float;
precision highp sampler2D;
varying vec2 vUv;
uniform sampler2D uSource;
uniform float uAspectRatio;
uniform vec3 uPointValue;
uniform vec2 uPoint;
uniform float uPointRadiusSq;

void main() {
  vec2 delta = vUv - uPoint;
  delta.x *= uAspectRatio;
  vec3 deposit = pow(2.0, -dot(delta, delta) / uPointRadiusSq) * uPointValue;
  vec3 existing = texture2D(uSource, vUv).xyz;
  gl_FragColor = vec4(min(existing + deposit, 1.0), 1.0);
}
`;

const GLYPH_STATE_SHADER_SRC = `
precision highp float;
precision highp sampler2D;
varying vec2 vUv;
uniform sampler2D uField;
uniform sampler2D uPrevState;
uniform float uPaletteMax;
uniform float uThreshold;

void main() {
  float level = clamp(texture2D(uField, vUv).r, 0.0, 1.0);
  float bucket = min(uPaletteMax, floor(level * uPaletteMax));
  vec4 prev = texture2D(uPrevState, vUv);
  float prevBucket = floor(prev.r * 255.0 + 0.5);
  float prevLevel = prev.g;
  float initialized = prev.b;

  if (initialized > 0.5 && bucket > 0.5 && abs(level - prevLevel) < uThreshold) {
    gl_FragColor = prev;
  } else {
    gl_FragColor = vec4(bucket / 255.0, level, 1.0, 1.0);
  }
}
`;

const GLYPH_RENDER_SHADER_SRC = `
precision highp float;
precision highp sampler2D;
varying vec2 vUv;
uniform sampler2D uGlyphState;
uniform sampler2D uGlyphAtlas;
uniform vec2 uGridSize;
uniform float uPaletteLength;

void main() {
  vec2 gridPos = vUv * uGridSize;
  vec2 cellIndex = floor(gridPos);
  vec2 cellUv = fract(gridPos);
  vec2 stateUv = (cellIndex + 0.5) / uGridSize;
  float bucket = floor(texture2D(uGlyphState, stateUv).r * 255.0 + 0.5);
  if (bucket < 0.5) {
    gl_FragColor = vec4(0.0);
    return;
  }
  vec2 atlasUv = vec2((bucket + cellUv.x) / uPaletteLength, 1.0 - cellUv.y);
  gl_FragColor = texture2D(uGlyphAtlas, atlasUv);
}
`;

type GLContext = WebGLRenderingContext | WebGL2RenderingContext;

function compileShader(gl: GLContext, source: string, type: number): WebGLShader {
  const shader = gl.createShader(type);
  if (!shader) throw new Error('Unable to create a WebGL shader.');
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(shader) ?? 'Shader compilation failed.';
    gl.deleteShader(shader);
    throw new Error(log);
  }
  return shader;
}

function linkProgram(gl: GLContext, vertexShader: WebGLShader, fragmentSource: string): ShaderProgram {
  const fragmentShader = compileShader(gl, fragmentSource, gl.FRAGMENT_SHADER);
  const program = gl.createProgram();
  if (!program) {
    gl.deleteShader(fragmentShader);
    throw new Error('Unable to create a WebGL program.');
  }
  gl.attachShader(program, vertexShader);
  gl.attachShader(program, fragmentShader);
  gl.bindAttribLocation(program, 0, 'aPosition');
  gl.linkProgram(program);
  gl.deleteShader(fragmentShader);

  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    const log = gl.getProgramInfoLog(program) ?? 'Program linking failed.';
    gl.deleteProgram(program);
    throw new Error(log);
  }

  const uniforms: Record<string, WebGLUniformLocation | null> = {};
  const count = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS) as number;
  for (let i = 0; i < count; i++) {
    const name = gl.getActiveUniform(program, i)?.name;
    if (name) uniforms[name] = gl.getUniformLocation(program, name);
  }
  return { program, uniforms };
}

class AmbientEnvelope {
  private strength: number;
  private readonly fallTau: number;
  private readonly riseTau: number;
  private readonly idleMs: number;
  private readonly threshold: number;
  private lastInputMs = 0;

  constructor(options?: {
    strength?: number;
    fallTau?: number;
    riseTau?: number;
    idleMs?: number;
    threshold?: number;
  }) {
    this.strength = options?.strength ?? 1;
    this.fallTau = options?.fallTau ?? 0.71;
    this.riseTau = options?.riseTau ?? 5.7;
    this.idleMs = options?.idleMs ?? 100;
    this.threshold = options?.threshold ?? 0.01;
  }

  notifyInput(nowMs: number): void {
    this.lastInputMs = nowMs;
  }

  update(nowMs: number, dt: number, enabled = true): { strength: number } | null {
    if (!enabled) return null;
    const recentlyActive = nowMs - this.lastInputMs < this.idleMs;
    const target = recentlyActive ? 0 : 1;
    const tau = recentlyActive ? this.fallTau : this.riseTau;
    this.strength += (target - this.strength) * (1 - Math.pow(0.001, dt / tau));
    return this.strength < this.threshold ? null : { strength: this.strength };
  }
}

class FluidSolver {
  private readonly gl: GLContext;
  private readonly simInternalFormat: number;
  private readonly simFormat: number;
  private readonly simType: number;
  private readonly scalarInternalFormat: number;
  private readonly scalarFormat: number;
  private readonly vec2InternalFormat: number;
  private readonly vec2Format: number;
  private readonly linearFiltering: boolean;
  private readonly programs: ShaderProgram[] = [];
  private readonly splatProgram: ShaderProgram;
  private readonly divergenceProgram: ShaderProgram;
  private readonly pressureProgram: ShaderProgram;
  private readonly gradientSubtractProgram: ShaderProgram;
  private readonly advectionProgram: ShaderProgram;
  private readonly glyphStateProgram: ShaderProgram;
  private readonly glyphRenderProgram: ShaderProgram;
  private quadVertexBuffer: WebGLBuffer | null = null;
  private quadIndexBuffer: WebGLBuffer | null = null;
  private glyphAtlasTexture: WebGLTexture | null = null;
  private paletteLength = 1;
  private dyeField?: PingPongTarget;
  private velocityField?: PingPongTarget;
  private divergenceField?: RenderTarget;
  private pressureField?: PingPongTarget;
  private glyphStateField?: PingPongTarget;
  private gridColumns = 0;
  private gridRows = 0;

  constructor(canvas: HTMLCanvasElement) {
    const contextAttrs: WebGLContextAttributes = {
      premultipliedAlpha: true,
      alpha: true,
      antialias: false,
      depth: false,
      stencil: false,
      powerPreference: 'default',
    };
    const gl2 = canvas.getContext('webgl2', contextAttrs);
    if (gl2 && gl2.getExtension('EXT_color_buffer_float')) {
      this.gl = gl2;
      this.simInternalFormat = gl2.RGBA16F;
      this.simFormat = gl2.RGBA;
      this.simType = gl2.HALF_FLOAT;
      this.scalarInternalFormat = gl2.R16F;
      this.scalarFormat = gl2.RED;
      this.vec2InternalFormat = gl2.RG16F;
      this.vec2Format = gl2.RG;
      this.linearFiltering = true;
    } else {
      const gl1 = gl2 ?? canvas.getContext('webgl', contextAttrs);
      if (!gl1) throw new Error('WebGL is unavailable.');
      this.gl = gl1;
      const halfFloatExt = gl1.getExtension('OES_texture_half_float');
      const halfColorExt = halfFloatExt ? gl1.getExtension('EXT_color_buffer_half_float') : null;
      if (halfFloatExt && halfColorExt) {
        this.simInternalFormat = gl1.RGBA;
        this.simFormat = gl1.RGBA;
        this.simType = halfFloatExt.HALF_FLOAT_OES;
        this.linearFiltering = Boolean(gl1.getExtension('OES_texture_half_float_linear'));
      } else {
        if (!gl1.getExtension('OES_texture_float')) {
          throw new Error('Floating-point WebGL textures are unavailable.');
        }
        gl1.getExtension('WEBGL_color_buffer_float');
        this.simInternalFormat = gl1.RGBA;
        this.simFormat = gl1.RGBA;
        this.simType = gl1.FLOAT;
        this.linearFiltering = Boolean(gl1.getExtension('OES_texture_float_linear'));
      }
      this.scalarInternalFormat = this.simInternalFormat;
      this.scalarFormat = this.simFormat;
      this.vec2InternalFormat = this.simInternalFormat;
      this.vec2Format = this.simFormat;
    }

    const gl = this.gl;
    const vertexShader = compileShader(gl, VERTEX_SHADER_SRC, gl.VERTEX_SHADER);
    try {
      const register = (fragmentSource: string): ShaderProgram => {
        const compiled = linkProgram(gl, vertexShader, fragmentSource);
        this.programs.push(compiled);
        return compiled;
      };

      this.splatProgram = register(SPLAT_SHADER_SRC);
      this.divergenceProgram = register(DIVERGENCE_SHADER_SRC);
      this.pressureProgram = register(PRESSURE_SHADER_SRC);
      this.gradientSubtractProgram = register(GRADIENT_SUBTRACT_SHADER_SRC);
      this.advectionProgram = register(this.linearFiltering ? ADVECTION_LINEAR_SHADER_SRC : ADVECTION_SHADER_SRC);
      this.glyphStateProgram = register(GLYPH_STATE_SHADER_SRC);
      this.glyphRenderProgram = register(GLYPH_RENDER_SHADER_SRC);

      this.quadVertexBuffer = gl.createBuffer();
      this.quadIndexBuffer = gl.createBuffer();
      if (!this.quadVertexBuffer || !this.quadIndexBuffer) {
        throw new Error('Unable to create WebGL buffers.');
      }

      gl.bindBuffer(gl.ARRAY_BUFFER, this.quadVertexBuffer);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, -1, 1, 1, 1, 1, -1]), gl.STATIC_DRAW);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.quadIndexBuffer);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array([0, 1, 2, 0, 2, 3]), gl.STATIC_DRAW);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      gl.enableVertexAttribArray(0);
      gl.disable(gl.BLEND);
      gl.disable(gl.DEPTH_TEST);
    } catch (error) {
      this.destroy();
      throw error;
    } finally {
      gl.deleteShader(vertexShader);
    }
  }

  setGlyphAtlas(atlasCanvas: HTMLCanvasElement, paletteLength: number): void {
    const gl = this.gl;
    if (this.glyphAtlasTexture) gl.deleteTexture(this.glyphAtlasTexture);
    const texture = gl.createTexture();
    if (!texture) throw new Error('Unable to create glyph atlas texture.');
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, atlasCanvas);
    this.glyphAtlasTexture = texture;
    this.paletteLength = Math.max(1, paletteLength);
  }

  resize(simWidth: number, simHeight: number, sampleCols = simWidth, sampleRows = simHeight): void {
    this.deleteTargets();
    this.gridColumns = sampleCols;
    this.gridRows = sampleRows;
    const advectFilter = this.linearFiltering ? this.gl.LINEAR : this.gl.NEAREST;
    this.dyeField = this.createPingPongTarget(
      simWidth,
      simHeight,
      this.scalarInternalFormat,
      this.scalarFormat,
      this.simType,
      advectFilter,
    );
    this.velocityField = this.createPingPongTarget(
      simWidth,
      simHeight,
      this.vec2InternalFormat,
      this.vec2Format,
      this.simType,
      advectFilter,
    );
    this.divergenceField = this.createTarget(
      simWidth,
      simHeight,
      this.scalarInternalFormat,
      this.scalarFormat,
      this.simType,
    );
    this.pressureField = this.createPingPongTarget(
      simWidth,
      simHeight,
      this.scalarInternalFormat,
      this.scalarFormat,
      this.simType,
    );
    this.glyphStateField = this.createPingPongTarget(
      sampleCols,
      sampleRows,
      this.gl.RGBA,
      this.gl.RGBA,
      this.gl.UNSIGNED_BYTE,
    );
  }

  splat(
    x: number,
    y: number,
    vx: number,
    vy: number,
    options: { radius: number; aspectRatio: number; colorStrength?: number },
  ): void {
    const gl = this.gl;
    const velocity = this.requireTarget(this.velocityField);
    const dye = this.requireTarget(this.dyeField);
    const prog = this.splatProgram;
    const colorStrength = options.colorStrength ?? 1;

    gl.useProgram(prog.program);
    gl.uniform1i(prog.uniforms.uSource, velocity.read().attach(0));
    gl.uniform1f(prog.uniforms.uAspectRatio, options.aspectRatio);
    gl.uniform2f(prog.uniforms.uPoint, x, y);
    gl.uniform3f(prog.uniforms.uPointValue, vx, vy, 1);
    gl.uniform1f(prog.uniforms.uPointRadiusSq, options.radius * options.radius);
    this.blit(velocity.write());
    velocity.swap();

    gl.uniform1i(prog.uniforms.uSource, dye.read().attach(0));
    gl.uniform3f(prog.uniforms.uPointValue, colorStrength, colorStrength, colorStrength);
    this.blit(dye.write());
    dye.swap();
  }

  step(options?: {
    dt?: number;
    velocityDissipation?: number;
    dyeDissipation?: number;
    pressureIterations?: number;
  }): void {
    const dt = options?.dt ?? 1 / 60;
    const velocityDissipation = options?.velocityDissipation ?? 0.99;
    const dyeDissipation = options?.dyeDissipation ?? 0.96;
    const pressureIterations = options?.pressureIterations ?? 19;

    const gl = this.gl;
    const velocity = this.requireTarget(this.velocityField);
    const dye = this.requireTarget(this.dyeField);
    const divergence = this.requireTarget(this.divergenceField);
    const pressure = this.requireTarget(this.pressureField);

    gl.useProgram(this.divergenceProgram.program);
    gl.uniform2f(this.divergenceProgram.uniforms.uTexelSize, velocity.texelSizeX, velocity.texelSizeY);
    gl.uniform1i(this.divergenceProgram.uniforms.uVelocity, velocity.read().attach(0));
    this.blit(divergence);

    gl.useProgram(this.pressureProgram.program);
    gl.uniform2f(this.pressureProgram.uniforms.uTexelSize, velocity.texelSizeX, velocity.texelSizeY);
    gl.uniform1i(this.pressureProgram.uniforms.uDivergence, divergence.attach(0));
    for (let i = 0; i < pressureIterations; i++) {
      gl.uniform1i(this.pressureProgram.uniforms.uPressure, pressure.read().attach(1));
      this.blit(pressure.write());
      pressure.swap();
    }

    gl.useProgram(this.gradientSubtractProgram.program);
    gl.uniform2f(this.gradientSubtractProgram.uniforms.uTexelSize, velocity.texelSizeX, velocity.texelSizeY);
    gl.uniform1i(this.gradientSubtractProgram.uniforms.uPressure, pressure.read().attach(0));
    gl.uniform1i(this.gradientSubtractProgram.uniforms.uVelocity, velocity.read().attach(1));
    this.blit(velocity.write());
    velocity.swap();

    const advect = this.advectionProgram;
    gl.useProgram(advect.program);
    gl.uniform1f(advect.uniforms.uDt, dt);
    gl.uniform2f(advect.uniforms.uTexelSize, velocity.texelSizeX, velocity.texelSizeY);
    if (advect.uniforms.uOutputTexel) {
      gl.uniform2f(advect.uniforms.uOutputTexel, velocity.texelSizeX, velocity.texelSizeY);
    }
    gl.uniform1i(advect.uniforms.uVelocity, velocity.read().attach(0));
    gl.uniform1i(advect.uniforms.uSource, velocity.read().attach(0));
    gl.uniform1f(advect.uniforms.uDissipation, velocityDissipation);
    this.blit(velocity.write());
    velocity.swap();

    if (advect.uniforms.uOutputTexel) {
      gl.uniform2f(advect.uniforms.uOutputTexel, dye.texelSizeX, dye.texelSizeY);
    }
    gl.uniform1i(advect.uniforms.uVelocity, velocity.read().attach(0));
    gl.uniform1i(advect.uniforms.uSource, dye.read().attach(1));
    gl.uniform1f(advect.uniforms.uDissipation, dyeDissipation);
    this.blit(dye.write());
    dye.swap();
  }

  renderGlyphs(brightnessThreshold: number): void {
    const gl = this.gl;
    if (!this.glyphAtlasTexture) return;
    const dye = this.requireTarget(this.dyeField);
    const state = this.requireTarget(this.glyphStateField);

    gl.useProgram(this.glyphStateProgram.program);
    gl.uniform1i(this.glyphStateProgram.uniforms.uField, dye.read().attach(0));
    gl.uniform1i(this.glyphStateProgram.uniforms.uPrevState, state.read().attach(1));
    gl.uniform1f(this.glyphStateProgram.uniforms.uPaletteMax, Math.max(1, this.paletteLength - 1));
    gl.uniform1f(this.glyphStateProgram.uniforms.uThreshold, brightnessThreshold);
    this.blit(state.write());
    state.swap();

    gl.useProgram(this.glyphRenderProgram.program);
    gl.uniform1i(this.glyphRenderProgram.uniforms.uGlyphState, state.read().attach(0));
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.glyphAtlasTexture);
    gl.uniform1i(this.glyphRenderProgram.uniforms.uGlyphAtlas, 1);
    gl.uniform2f(this.glyphRenderProgram.uniforms.uGridSize, this.gridColumns, this.gridRows);
    gl.uniform1f(this.glyphRenderProgram.uniforms.uPaletteLength, this.paletteLength);
    this.blit();
  }

  clearScreen(): void {
    const gl = this.gl;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
  }

  destroy(): void {
    const gl = this.gl;
    this.deleteTargets();
    if (this.glyphAtlasTexture) {
      gl.deleteTexture(this.glyphAtlasTexture);
      this.glyphAtlasTexture = null;
    }
    for (const { program } of this.programs) gl.deleteProgram(program);
    this.programs.length = 0;
    gl.deleteBuffer(this.quadVertexBuffer);
    gl.deleteBuffer(this.quadIndexBuffer);
    this.quadVertexBuffer = null;
    this.quadIndexBuffer = null;
  }

  private requireTarget<T>(target: T | undefined): T {
    if (!target) throw new Error('The fluid simulation has not been sized.');
    return target;
  }

  private blit(target?: RenderTarget): void {
    const gl = this.gl;
    if (target) {
      gl.viewport(0, 0, target.width, target.height);
      gl.bindFramebuffer(gl.FRAMEBUFFER, target.fbo);
    } else {
      gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    }
    gl.drawElements(gl.TRIANGLES, 6, gl.UNSIGNED_SHORT, 0);
  }

  private createTarget(
    width: number,
    height: number,
    internalFormat: number = this.simInternalFormat,
    format: number = this.simFormat,
    type: number = this.simType,
    filter: number = this.gl.NEAREST,
  ): RenderTarget {
    const gl = this.gl;
    const texture = gl.createTexture();
    const fbo = gl.createFramebuffer();
    if (!texture || !fbo) {
      gl.deleteTexture(texture);
      gl.deleteFramebuffer(fbo);
      throw new Error('Unable to create a framebuffer.');
    }

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, internalFormat, width, height, 0, format, type, null);

    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) {
      if (internalFormat !== this.simInternalFormat) {
        gl.texImage2D(gl.TEXTURE_2D, 0, this.simInternalFormat, width, height, 0, this.simFormat, type, null);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
      }
      if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) {
        gl.deleteFramebuffer(fbo);
        gl.deleteTexture(texture);
        throw new Error('The device cannot render the required WebGL framebuffer format.');
      }
    }

    gl.viewport(0, 0, width, height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);

    return {
      fbo,
      texture,
      width,
      height,
      attach: (unit: number) => {
        gl.activeTexture(gl.TEXTURE0 + unit);
        gl.bindTexture(gl.TEXTURE_2D, texture);
        return unit;
      },
    };
  }

  private createPingPongTarget(
    width: number,
    height: number,
    internalFormat: number = this.simInternalFormat,
    format: number = this.simFormat,
    type: number = this.simType,
    filter: number = this.gl.NEAREST,
  ): PingPongTarget {
    let front = this.createTarget(width, height, internalFormat, format, type, filter);
    let back: RenderTarget;
    try {
      back = this.createTarget(width, height, internalFormat, format, type, filter);
    } catch (error) {
      this.deleteTarget(front);
      throw error;
    }
    return {
      width,
      height,
      texelSizeX: 1 / width,
      texelSizeY: 1 / height,
      read: () => front,
      write: () => back,
      swap: () => {
        [front, back] = [back, front];
      },
      buffers: () => [front, back],
    };
  }

  private deleteTarget(target?: RenderTarget): void {
    if (!target) return;
    this.gl.deleteTexture(target.texture);
    this.gl.deleteFramebuffer(target.fbo);
  }

  private deletePingPongTarget(target?: PingPongTarget): void {
    if (!target) return;
    for (const buffer of target.buffers()) this.deleteTarget(buffer);
  }

  private deleteTargets(): void {
    this.deletePingPongTarget(this.dyeField);
    this.deletePingPongTarget(this.velocityField);
    this.deleteTarget(this.divergenceField);
    this.deletePingPongTarget(this.pressureField);
    this.deletePingPongTarget(this.glyphStateField);
    this.dyeField = undefined;
    this.velocityField = undefined;
    this.divergenceField = undefined;
    this.pressureField = undefined;
    this.glyphStateField = undefined;
  }
}

class FrameClock {
  private readonly maxDelta: number;
  private lastTimestamp = 0;

  constructor(maxDelta = 0.1) {
    this.maxDelta = maxDelta;
  }

  reset(): void {
    this.lastTimestamp = 0;
  }

  tick(nowMs: number): number {
    const dt = this.lastTimestamp
      ? Math.min((nowMs - this.lastTimestamp) / 1000, this.maxDelta)
      : 1 / 60;
    this.lastTimestamp = nowMs;
    return dt;
  }
}

class PointerQueue {
  private previous?: Point2D;
  private pending?: PointerImpulse;

  enter(point: Point2D): void {
    this.previous = point;
    this.pending = undefined;
  }

  press(point: Point2D): void {
    this.enter(point);
    this.pending = { ...point, dx: 10, dy: 10 };
  }

  move(point: Point2D, gain: number): void {
    if (this.previous) {
      this.pending = {
        ...point,
        dx: (this.pending?.dx ?? 0) + (point.x - this.previous.x) * gain,
        dy: (this.pending?.dy ?? 0) + (point.y - this.previous.y) * gain,
      };
    }
    this.previous = point;
  }

  consume(): PointerImpulse | undefined {
    const impulse = this.pending;
    this.pending = undefined;
    return impulse;
  }

  reset(): void {
    this.previous = undefined;
    this.pending = undefined;
  }
}

function sortGlyphsByLuminance(chars: string, fontFamily: string): string[] {
  const unique = [...new Set(chars)].filter((ch) => ch !== ' ');
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return [' ', ...unique];

  canvas.width = 32;
  canvas.height = 32;
  const ranked = unique.map((character) => {
    ctx.fillStyle = 'black';
    ctx.fillRect(0, 0, 32, 32);
    ctx.font = `100 32px ${fontFamily}`;
    ctx.fillStyle = 'white';
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'center';
    ctx.fillText(character, 16, 16);

    const data = ctx.getImageData(0, 0, 32, 32).data;
    let sum = 0;
    for (let i = 0; i < data.length; i += 4) sum += data[i];
    return { character, brightness: sum };
  });

  ranked.sort((a, b) => a.brightness - b.brightness);
  return [' ', ...ranked.map((entry) => entry.character)];
}

function computeGridLayout(
  stageWidth: number,
  stageHeight: number,
  viewportWidth: number,
  grid: GridConfig,
): GridLayout {
  const cellWidth = grid.size;
  const cellHeight = Math.round(grid.size / grid.ratio);
  const fontSize =
    ((cellWidth * LAYOUT_METRICS.unitsPerEm) / LAYOUT_METRICS.defaultAdvance) * grid.fontScale;

  let alignOffset = 0;
  if (viewportWidth < LAYOUT_METRICS.desktopBreakpoint) {
    const safeZone =
      viewportWidth >= LAYOUT_METRICS.mobileWideBreakpoint
        ? LAYOUT_METRICS.mobileWideSafeZone
        : LAYOUT_METRICS.mobileSafeZone;
    const step = LAYOUT_METRICS.mobileContainerStep;
    const containerWidth = Math.floor(Math.max(0, viewportWidth - safeZone) / step) * step;
    alignOffset = (viewportWidth - containerWidth) / 2 - 0.5;
  }

  const offsetX = alignOffset - Math.ceil(alignOffset / cellWidth) * cellWidth;
  const columns = Math.max(1, Math.ceil((stageWidth - offsetX) / cellWidth));
  const rows = Math.max(1, Math.ceil(stageHeight / cellHeight));

  return {
    cellWidth,
    cellHeight,
    fontSize,
    columns,
    rows,
    offsetX,
    width: columns * cellWidth,
    height: rows * cellHeight,
  };
}

function buildGlyphAtlasCanvas(
  glyphs: readonly string[],
  layout: GridLayout,
  fontFamily: string,
  color: string,
  dpr: number,
  clipCells: boolean,
): HTMLCanvasElement {
  const cellW = Math.max(1, Math.round(layout.cellWidth * dpr));
  const cellH = Math.max(1, Math.round(layout.cellHeight * dpr));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, glyphs.length * cellW);
  canvas.height = cellH;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.font = `100 ${layout.fontSize * dpr}px ${fontFamily}`;
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  for (let i = 0; i < glyphs.length; i++) {
    const ch = glyphs[i];
    if (ch === ' ') continue;
    const x = i * cellW;
    ctx.save();
    if (clipCells) {
      ctx.beginPath();
      ctx.rect(x, 0, cellW, cellH);
      ctx.clip();
    }
    ctx.fillText(ch, x + cellW * 0.5, cellH * 0.5);
    ctx.restore();
  }
  return canvas;
}

class FluidBackgroundController {
  private readonly config: FluidConfig;
  private readonly stage: HTMLElement;
  private readonly frame: HTMLElement;
  private readonly canvas: HTMLCanvasElement;
  private readonly grid: HTMLElement;
  private readonly ambientEnvelope = new AmbientEnvelope();
  private readonly clock = new FrameClock();
  private readonly pointer = new PointerQueue();
  private readonly ambientPositions: Point2D[] = [
    { x: 0, y: 0 },
    { x: 0, y: 0 },
  ];

  private solver?: FluidSolver;
  private layout?: GridLayout;
  private sortedChars: string[] = [' '];
  private fontFamily = 'BackgroundPaper, monospace';
  private glyphColor = '#B9A2CF';
  private atlasDpr = 0;
  private atlasFontSize = 0;
  private simColumns = 0;
  private accumulator = 0;
  private animationFrame = 0;
  private resizeFrame = 0;
  private resizeObserver?: ResizeObserver;
  private intersectionObserver?: IntersectionObserver;
  private reducedMotion?: MediaQueryList;
  private isIntersecting = false;
  private initializing = false;
  private failed = false;
  private contextLost = false;
  private simulationTimeMs = 0;
  private ambientReady = false;
  private destroyed = false;

  constructor(elements: FluidBackgroundElements, config: FluidConfig) {
    this.stage = elements.stage;
    this.frame = elements.frame;
    this.canvas = elements.canvas;
    this.grid = elements.grid;
    this.config = config;
  }

  start(): void {
    this.reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    this.reducedMotion.addEventListener('change', this.updateAnimationState);
    this.addEventListeners();

    this.resizeObserver = new ResizeObserver(this.scheduleGridBuild);
    this.resizeObserver.observe(this.stage);

    this.intersectionObserver = new IntersectionObserver(
      ([entry]) => {
        this.isIntersecting = entry?.isIntersecting ?? false;
        this.updateAnimationState();
      },
      { rootMargin: '0px' },
    );
    this.intersectionObserver.observe(this.stage);

    this.updateAnimationState();
  }

  destroy(): void {
    this.destroyed = true;
    cancelAnimationFrame(this.animationFrame);
    cancelAnimationFrame(this.resizeFrame);
    this.resizeObserver?.disconnect();
    this.intersectionObserver?.disconnect();
    this.reducedMotion?.removeEventListener('change', this.updateAnimationState);
    this.removeEventListeners();
    this.releaseSolver();
  }

  private get shouldAnimate(): boolean {
    return (
      !this.destroyed &&
      !this.failed &&
      !this.contextLost &&
      this.isIntersecting &&
      !this.reducedMotion?.matches &&
      document.visibilityState !== 'hidden'
    );
  }

  private async initialize(): Promise<void> {
    this.initializing = true;
    try {
      await document.fonts.ready;
      if (!this.shouldAnimate) return;
      const style = getComputedStyle(this.frame);
      this.fontFamily = style.fontFamily || 'BackgroundPaper, monospace';
      this.glyphColor = style.color || '#B9A2CF';
      this.sortedChars = sortGlyphsByLuminance(this.config.chars, this.fontFamily);
      this.solver = new FluidSolver(this.canvas);
      this.buildGrid();
    } catch (error) {
      this.fail(error);
    } finally {
      this.initializing = false;
      this.updateAnimationState();
    }
  }

  private releaseSolver(): void {
    cancelAnimationFrame(this.animationFrame);
    this.animationFrame = 0;
    this.solver?.destroy();
    this.solver = undefined;
    this.layout = undefined;
    this.atlasDpr = 0;
    this.atlasFontSize = 0;
    this.grid.replaceChildren();
    this.pointer.reset();
    this.ambientReady = false;
  }

  private fail(error: unknown): void {
    this.failed = true;
    this.releaseSolver();
    console.warn('Fluid letter background could not start or continue.', error);
  }

  private readonly handleContextLost = (event: Event): void => {
    event.preventDefault();
    this.contextLost = true;
    this.releaseSolver();
  };

  private readonly handleContextRestored = (): void => {
    this.contextLost = false;
    this.failed = false;
    this.updateAnimationState();
  };

  private readonly scheduleGridBuild = (): void => {
    cancelAnimationFrame(this.resizeFrame);
    this.resizeFrame = requestAnimationFrame(() => {
      if (this.destroyed) return;
      try {
        this.buildGrid();
        this.updateAnimationState();
      } catch (error) {
        this.fail(error);
      }
    });
  };

  private readonly handlePointerEnter = (event: PointerEvent): void => {
    if (event.isPrimary) this.pointer.enter(this.getPointerPosition(event));
  };

  private readonly handlePointerLeave = (event: PointerEvent): void => {
    if (event.isPrimary) this.pointer.reset();
  };

  private readonly handlePointerDown = (event: PointerEvent): void => {
    if (!event.isPrimary || !this.shouldAnimate) return;
    this.pointer.press(this.getPointerPosition(event));
    this.ambientEnvelope.notifyInput(performance.now());
  };

  private readonly handlePointerMove = (event: PointerEvent): void => {
    if (!event.isPrimary || !this.shouldAnimate) return;
    const touchBoost = event.pointerType === 'touch' ? 1.6 : 1;
    this.pointer.move(this.getPointerPosition(event), this.config.swirl * touchBoost);
    this.ambientEnvelope.notifyInput(performance.now());
  };

  private readonly updateAnimationState = (): void => {
    if (this.destroyed) return;
    cancelAnimationFrame(this.animationFrame);
    this.animationFrame = 0;
    this.canvas.style.visibility = this.reducedMotion?.matches ? 'hidden' : '';

    if (!this.shouldAnimate) {
      this.pointer.reset();
      this.accumulator = 0;
      if (this.reducedMotion?.matches) this.solver?.clearScreen();
      return;
    }
    if (!this.solver && !this.initializing) {
      void this.initialize();
      return;
    }
    if (this.solver && this.layout) {
      this.clock.reset();
      this.animationFrame = requestAnimationFrame(this.render);
    }
  };

  private readonly render = (nowMs: number): void => {
    try {
      this.renderFrame(nowMs);
    } catch (error) {
      this.fail(error);
    }
  };

  private buildGrid(): void {
    const solver = this.solver;
    if (!solver || !this.stage.clientWidth || !this.stage.clientHeight) return;

    const next = computeGridLayout(
      this.stage.clientWidth,
      this.stage.clientHeight,
      window.innerWidth,
      this.config.grid,
    );
    this.frame.style.left = `${next.offsetX}px`;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const targetCanvasW = Math.max(1, Math.round(next.width * dpr));
    const targetCanvasH = Math.max(1, Math.round(next.height * dpr));

    if (
      this.layout &&
      this.layout.columns === next.columns &&
      this.layout.rows === next.rows &&
      this.canvas.width === targetCanvasW &&
      this.canvas.height === targetCanvasH &&
      this.atlasDpr === dpr
    ) {
      this.layout = next;
      return;
    }

    this.layout = next;
    const { columns, rows, width, height } = next;

    this.frame.style.width = `${width}px`;
    this.frame.style.height = `${height}px`;
    this.canvas.width = targetCanvasW;
    this.canvas.height = targetCanvasH;

    if (this.atlasDpr !== dpr || this.atlasFontSize !== next.fontSize) {
      const atlasCanvas = buildGlyphAtlasCanvas(
        this.sortedChars,
        next,
        this.fontFamily,
        this.glyphColor,
        dpr,
        this.config.grid.clipCells,
      );
      solver.setGlyphAtlas(atlasCanvas, this.sortedChars.length);
      atlasCanvas.width = 0;
      atlasCanvas.height = 0;
      this.atlasDpr = dpr;
      this.atlasFontSize = next.fontSize;
    }

    this.simColumns = columns;
    const simRows = Math.max(1, Math.round((this.simColumns * height) / width));
    solver.resize(this.simColumns, simRows, columns, rows);
    solver.clearScreen();
    this.accumulator = 0;
    this.clock.reset();
    this.pointer.reset();
    this.ambientReady = false;
  }

  private addEventListeners(): void {
    this.stage.addEventListener('pointerenter', this.handlePointerEnter);
    this.stage.addEventListener('pointerleave', this.handlePointerLeave);
    this.stage.addEventListener('pointercancel', this.handlePointerLeave);
    this.stage.addEventListener('pointerdown', this.handlePointerDown);
    this.stage.addEventListener('pointermove', this.handlePointerMove);
    document.addEventListener('visibilitychange', this.updateAnimationState);
    this.canvas.addEventListener('webglcontextlost', this.handleContextLost);
    this.canvas.addEventListener('webglcontextrestored', this.handleContextRestored);
  }

  private removeEventListeners(): void {
    this.stage.removeEventListener('pointerenter', this.handlePointerEnter);
    this.stage.removeEventListener('pointerleave', this.handlePointerLeave);
    this.stage.removeEventListener('pointercancel', this.handlePointerLeave);
    this.stage.removeEventListener('pointerdown', this.handlePointerDown);
    this.stage.removeEventListener('pointermove', this.handlePointerMove);
    document.removeEventListener('visibilitychange', this.updateAnimationState);
    this.canvas.removeEventListener('webglcontextlost', this.handleContextLost);
    this.canvas.removeEventListener('webglcontextrestored', this.handleContextRestored);
  }

  private getPointerPosition(event: PointerEvent): Point2D {
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: event.clientX - rect.left,
      y: event.clientY - rect.top,
    };
  }

  private renderFrame(nowMs: number): void {
    const solver = this.solver;
    if (!solver || !this.layout || !this.shouldAnimate) return;

    this.accumulator += this.clock.tick(nowMs);
    let steps = Math.floor(this.accumulator / SOLVER_CONFIG.fixedStep);
    if (steps > SOLVER_CONFIG.maxSubsteps) {
      steps = SOLVER_CONFIG.maxSubsteps;
      this.accumulator = 0;
    } else {
      this.accumulator -= steps * SOLVER_CONFIG.fixedStep;
    }

    const invSteps = steps > 0 ? 1 / steps : 0;
    const impulse = steps > 0 ? this.pointer.consume() : undefined;

    for (let i = 0; i < steps; i++) {
      if (impulse) {
        this.splat(impulse.x, impulse.y, impulse.dx * invSteps, impulse.dy * invSteps, 1);
      }
      this.updateAmbientPointers(nowMs, SOLVER_CONFIG.fixedStep);
      solver.step({
        dt: SOLVER_CONFIG.fixedStep,
        velocityDissipation: this.config.flowFade,
        dyeDissipation: this.config.inkOut,
        pressureIterations: SOLVER_CONFIG.pressureIterations,
      });
    }

    if (steps > 0) solver.renderGlyphs(this.config.brightnessThreshold);
    this.animationFrame = requestAnimationFrame(this.render);
  }

  private splat(x: number, y: number, dx: number, dy: number, strength: number, scale = 1): void {
    const solver = this.solver;
    const layout = this.layout;
    if (!solver || !layout) return;

    const velocityScale = (2 * this.simColumns) / layout.width;
    solver.splat(
      x / layout.width,
      1 - y / layout.height,
      dx * strength * velocityScale,
      -dy * strength * velocityScale,
      {
        radius: (this.config.brushSize * scale) / layout.height,
        aspectRatio: layout.width / layout.height,
        colorStrength: strength * this.config.inkIn,
      },
    );
  }

  private updateAmbientPointers(nowMs: number, dt: number): void {
    const envelope = this.ambientEnvelope.update(nowMs, dt, SOLVER_CONFIG.ambientEnabled);
    if (!envelope || !this.layout) {
      this.ambientReady = false;
      return;
    }

    this.simulationTimeMs += 1000 * dt;
    AMBIENT_PATHS.forEach((path, index) => {
      const tracker = this.ambientPositions[index];
      const angle = path.speed * this.simulationTimeMs + path.phaseOffset;
      const normX = 0.5 + 0.5 * Math.cos(angle) * Math.sin(2 * angle + 2);
      const normY = 0.5 + 0.5 * Math.sin(angle) * Math.cos(3 * angle);

      const prevX = tracker.x;
      const prevY = tracker.y;
      tracker.x = normX * this.layout!.width;
      tracker.y = normY * this.layout!.height;

      const pulse = 1 + Math.sin(4e-4 * this.simulationTimeMs + index * Math.PI);
      const intensity = 0.3 * envelope.strength * pulse;
      const vx = this.ambientReady ? this.config.swirl * (tracker.x - prevX) : 0;
      const vy = this.ambientReady ? this.config.swirl * (tracker.y - prevY) : 0;
      this.splat(tracker.x, tracker.y, vx, vy, intensity, path.size);
    });
    this.ambientReady = true;
  }
}

export function startFluidBackground(elements: FluidBackgroundElements): () => void {
  const controller = new FluidBackgroundController(elements, FLUID_CONFIG);
  try {
    controller.start();
  } catch (error) {
    controller.destroy();
    throw error;
  }
  return () => controller.destroy();
}
