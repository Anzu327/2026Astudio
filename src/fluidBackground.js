// Fluid simulation and ASCII mapping adapted from the public Paper Mono background implementation.
// Reference: https://paper.design/mono (captured 2026-10-14), chunk 1071ugktmtf1w.js.
// Retains source shaders, pressure solve, advection, pointer dynamics and fixed timestep.
let settings = {
    grid: {
      size: 12,
      ratio: .5,
      fontScale: 0.88,
      clipCells: !0
    },
    chars: "*·-zutomayo",
    brightnessThreshold: .16,
    brushSize: 37,
    swirl: 26.5,
    inkIn: .732,
    inkOut: .964,
    flowFade: .985
  },
  layoutSettings = {
    desktopBreakpoint: 768,
    mobileSafeZone: 32,
    mobileWideBreakpoint: 640,
    mobileWideSafeZone: 56,
    mobileContainerStep: 60,
    desktopBleed: .5,
    cellWidth: settings.grid.size,
    cellHeight: Math.round(settings.grid.size / settings.grid.ratio)
  },
  simulationSettings = {
    autoPointer: !0,
    pressureIterations: 30,
    step: 1 / 60,
    maxSteps: 6
  };
class AutomaticPointerStrength {
  strength;
  fallTau;
  riseTau;
  idleMs;
  threshold;
  lastInput = 0;
  constructor({
    strength: e = 1,
    fallTau: t = .71,
    riseTau: i = 5.7,
    idleMs: r = 100,
    threshold: s = .01
  } = {}) {
    this.strength = e, this.fallTau = t, this.riseTau = i, this.idleMs = r, this.threshold = s;
  }
  notifyInput(e) {
    this.lastInput = e;
  }
  update(e, t, i = !0) {
    if (!i) return null;
    let r = e - this.lastInput < this.idleMs,
      s = r ? this.fallTau : this.riseTau;
    return (this.strength += (!r - this.strength) * (1 - Math.pow(.001, t / s)), this.strength < this.threshold) ? null : {
      strength: this.strength
    };
  }
}
let vertexShader = `
precision highp float;
attribute vec2 aPosition;
varying vec2 vUv, vL, vR, vT, vB;
uniform vec2 u_vertex_texel;
void main () {
  vUv = aPosition * .5 + .5;
  vL = vUv - vec2(u_vertex_texel.x, 0.);
  vR = vUv + vec2(u_vertex_texel.x, 0.);
  vT = vUv + vec2(0., u_vertex_texel.y);
  vB = vUv - vec2(0., u_vertex_texel.y);
  gl_Position = vec4(aPosition, 0., 1.);
}`,
  bilerpShader = `
vec4 bilerp (sampler2D sam, vec2 uv, vec2 tsize) {
  vec2 st = uv / tsize - 0.5;
  vec2 iuv = floor(st);
  vec2 fuv = fract(st);
  vec4 a = texture2D(sam, (iuv + vec2(0.5, 0.5)) * tsize);
  vec4 b = texture2D(sam, (iuv + vec2(1.5, 0.5)) * tsize);
  vec4 c = texture2D(sam, (iuv + vec2(0.5, 1.5)) * tsize);
  vec4 d = texture2D(sam, (iuv + vec2(1.5, 1.5)) * tsize);
  return mix(mix(a, b, fuv.x), mix(c, d, fuv.x), fuv.y);
}`,
  advectionShader = `
precision highp float;
precision highp sampler2D;
varying vec2 vUv;
uniform sampler2D u_velocity_txr, u_input_txr;
uniform vec2 u_vertex_texel, u_output_textel;
uniform float u_dt, u_dissipation;
${bilerpShader}
void main () {
  vec2 coord = vUv - u_dt * bilerp(u_velocity_txr, vUv, u_vertex_texel).xy * u_vertex_texel;
  gl_FragColor = u_dissipation * bilerp(u_input_txr, coord, u_output_textel);
}`,
  divergenceShader = `
precision highp float;
precision highp sampler2D;
varying highp vec2 vUv, vL, vR, vT, vB;
uniform sampler2D u_velocity_txr;
void main () {
  float L = texture2D(u_velocity_txr, vL).x;
  float R = texture2D(u_velocity_txr, vR).x;
  float T = texture2D(u_velocity_txr, vT).y;
  float B = texture2D(u_velocity_txr, vB).y;
  gl_FragColor = vec4(.5 * (R - L + T - B), 0., 0., 1.);
}`,
  pressureShader = `
precision highp float;
precision highp sampler2D;
varying highp vec2 vUv, vL, vR, vT, vB;
uniform sampler2D u_pressure_txr, u_divergence_txr;
void main () {
  float L = texture2D(u_pressure_txr, vL).x;
  float R = texture2D(u_pressure_txr, vR).x;
  float T = texture2D(u_pressure_txr, vT).x;
  float B = texture2D(u_pressure_txr, vB).x;
  float divergence = texture2D(u_divergence_txr, vUv).x;
  gl_FragColor = vec4((L + R + B + T - divergence) * .25, 0., 0., 1.);
}`,
  gradientSubtractShader = `
precision highp float;
precision highp sampler2D;
varying highp vec2 vUv, vL, vR, vT, vB;
uniform sampler2D u_pressure_txr, u_velocity_txr;
void main () {
  float L = texture2D(u_pressure_txr, vL).x;
  float R = texture2D(u_pressure_txr, vR).x;
  float T = texture2D(u_pressure_txr, vT).x;
  float B = texture2D(u_pressure_txr, vB).x;
  vec2 velocity = texture2D(u_velocity_txr, vUv).xy;
  velocity.xy -= vec2(R - L, T - B);
  gl_FragColor = vec4(velocity, 0., 1.);
}`,
  splatShader = `
precision highp float;
precision highp sampler2D;
varying vec2 vUv;
uniform sampler2D u_input_txr;
uniform float u_ratio;
uniform vec3 u_point_value;
uniform vec2 u_point;
uniform float u_point_size;
void main () {
  vec2 p = vUv - u_point.xy;
  p.x *= u_ratio;
  vec3 splat = pow(2., -dot(p, p) / u_point_size) * u_point_value;
  vec3 base = texture2D(u_input_txr, vUv).xyz;
  gl_FragColor = vec4(min(base + splat, 1.), 1.);
}`,
  readbackShader = `
precision highp float;
precision highp sampler2D;
varying vec2 vUv;
uniform sampler2D u_output_texture;
void main () {
  float v = clamp(texture2D(u_output_texture, vUv).r, 0., 1.);
  float hi = floor(v * 255.) / 255.;
  float lo = fract(v * 255.);
  gl_FragColor = vec4(hi, lo, 0., 1.);
}`,
  compileShader = (e, t, i) => {
    let r = e.createShader(i);
    if (!r) throw Error("Unable to create a WebGL shader.");
    if (e.shaderSource(r, t), e.compileShader(r), !e.getShaderParameter(r, e.COMPILE_STATUS)) {
      let t = e.getShaderInfoLog(r) ?? "Shader compilation failed.";
      throw e.deleteShader(r), Error(t);
    }
    return r;
  };
class FluidSimulation {
  gl;
  programs = [];
  splatProgram;
  divergenceProgram;
  pressureProgram;
  gradientSubtractProgram;
  advectionProgram;
  readbackProgram;
  quadVertexBuffer = null;
  quadIndexBuffer = null;
  outputColor;
  velocity;
  divergence;
  pressure;
  sample;
  readColumns = 0;
  readRows = 0;
  rawBuffer = new Uint8Array(0);
  pixelBuffer = new Float32Array(0);
  constructor(e) {
    const t = e.getContext("webgl", {
      premultipliedAlpha: !1,
      alpha: !0
    });
    if (!t) throw Error("WebGL is unavailable.");
    if (!t.getExtension("OES_texture_float")) throw Error("Floating-point WebGL textures are unavailable.");
    this.gl = t, t.getExtension("WEBGL_color_buffer_float");
    const i = compileShader(t, vertexShader, t.VERTEX_SHADER);
    try {
      const e = e => {
        let r = ((e, t, i) => {
          let r = compileShader(e, i, e.FRAGMENT_SHADER),
            s = e.createProgram();
          if (!s) throw e.deleteShader(r), Error("Unable to create a WebGL program.");
          if (e.attachShader(s, t), e.attachShader(s, r), e.bindAttribLocation(s, 0, "aPosition"), e.linkProgram(s), e.deleteShader(r), !e.getProgramParameter(s, e.LINK_STATUS)) {
            let t = e.getProgramInfoLog(s) ?? "Program linking failed.";
            throw e.deleteProgram(s), Error(t);
          }
          let a = {},
            o = e.getProgramParameter(s, e.ACTIVE_UNIFORMS);
          for (let t = 0; t < o; t++) {
            let i = e.getActiveUniform(s, t)?.name;
            i && (a[i] = e.getUniformLocation(s, i));
          }
          return {
            program: s,
            uniforms: a
          };
        })(t, i, e);
        return this.programs.push(r), r;
      };
      if (this.splatProgram = e(splatShader), this.divergenceProgram = e(divergenceShader), this.pressureProgram = e(pressureShader), this.gradientSubtractProgram = e(gradientSubtractShader), this.advectionProgram = e(advectionShader), this.readbackProgram = e(readbackShader), this.quadVertexBuffer = t.createBuffer(), this.quadIndexBuffer = t.createBuffer(), !this.quadVertexBuffer || !this.quadIndexBuffer) throw Error("Unable to create WebGL buffers.");
      t.bindBuffer(t.ARRAY_BUFFER, this.quadVertexBuffer), t.bufferData(t.ARRAY_BUFFER, new Float32Array([-1, -1, -1, 1, 1, 1, 1, -1]), t.STATIC_DRAW), t.bindBuffer(t.ELEMENT_ARRAY_BUFFER, this.quadIndexBuffer), t.bufferData(t.ELEMENT_ARRAY_BUFFER, new Uint16Array([0, 1, 2, 0, 2, 3]), t.STATIC_DRAW);
    } catch (e) {
      throw this.destroy(), e;
    } finally {
      t.deleteShader(i);
    }
  }
  resize(e, t, i = e, r = t) {
    this.deleteTargets(), this.readColumns = i, this.readRows = r, this.outputColor = this.createDoubleFramebuffer(e, t), this.velocity = this.createDoubleFramebuffer(e, t), this.divergence = this.createFramebuffer(e, t), this.pressure = this.createDoubleFramebuffer(e, t), this.sample = this.createReadbackFramebuffer(i, r), this.rawBuffer = new Uint8Array(i * r * 4), this.pixelBuffer = new Float32Array(i * r);
  }
  splat(e, t, i, r, {
    radius: s,
    aspectRatio: a,
    colorStrength: o = 1
  }) {
    let n = this.gl,
      h = this.requireTarget(this.velocity),
      u = this.requireTarget(this.outputColor),
      l = this.splatProgram;
    n.useProgram(l.program), n.uniform1i(l.uniforms.u_input_txr, h.read().attach(0)), n.uniform1f(l.uniforms.u_ratio, a), n.uniform2f(l.uniforms.u_point, e, t), n.uniform3f(l.uniforms.u_point_value, i, r, 1), n.uniform1f(l.uniforms.u_point_size, s * s), this.blit(h.write()), h.swap(), n.uniform1i(l.uniforms.u_input_txr, u.read().attach(0)), n.uniform3f(l.uniforms.u_point_value, o, o, o), this.blit(u.write()), u.swap();
  }
  step({
    dt: e = 1 / 60,
    velocityDissipation: t = .99,
    dyeDissipation: i = .96,
    pressureIterations: r = 19
  } = {}) {
    let s = this.gl,
      a = this.requireTarget(this.velocity),
      o = this.requireTarget(this.outputColor),
      n = this.requireTarget(this.divergence),
      h = this.requireTarget(this.pressure);
    s.useProgram(this.divergenceProgram.program), s.uniform2f(this.divergenceProgram.uniforms.u_vertex_texel, a.texelSizeX, a.texelSizeY), s.uniform1i(this.divergenceProgram.uniforms.u_velocity_txr, a.read().attach(0)), this.blit(n), s.useProgram(this.pressureProgram.program), s.uniform2f(this.pressureProgram.uniforms.u_vertex_texel, a.texelSizeX, a.texelSizeY), s.uniform1i(this.pressureProgram.uniforms.u_divergence_txr, n.attach(0));
    for (let e = 0; e < r; e++) s.uniform1i(this.pressureProgram.uniforms.u_pressure_txr, h.read().attach(1)), this.blit(h.write()), h.swap();
    s.useProgram(this.gradientSubtractProgram.program), s.uniform2f(this.gradientSubtractProgram.uniforms.u_vertex_texel, a.texelSizeX, a.texelSizeY), s.uniform1i(this.gradientSubtractProgram.uniforms.u_pressure_txr, h.read().attach(0)), s.uniform1i(this.gradientSubtractProgram.uniforms.u_velocity_txr, a.read().attach(1)), this.blit(a.write()), a.swap();
    let u = this.advectionProgram;
    s.useProgram(u.program), s.uniform1f(u.uniforms.u_dt, e), s.uniform2f(u.uniforms.u_vertex_texel, a.texelSizeX, a.texelSizeY), s.uniform2f(u.uniforms.u_output_textel, a.texelSizeX, a.texelSizeY), s.uniform1i(u.uniforms.u_velocity_txr, a.read().attach(0)), s.uniform1i(u.uniforms.u_input_txr, a.read().attach(0)), s.uniform1f(u.uniforms.u_dissipation, t), this.blit(a.write()), a.swap(), s.uniform2f(u.uniforms.u_output_textel, o.texelSizeX, o.texelSizeY), s.uniform1i(u.uniforms.u_velocity_txr, a.read().attach(0)), s.uniform1i(u.uniforms.u_input_txr, o.read().attach(1)), s.uniform1f(u.uniforms.u_dissipation, i), this.blit(o.write()), o.swap();
  }
  readBrightness() {
    let e = this.gl,
      t = this.requireTarget(this.outputColor),
      i = this.requireTarget(this.sample);
    e.useProgram(this.readbackProgram.program), e.uniform1i(this.readbackProgram.uniforms.u_output_texture, t.read().attach(0)), this.blit(i), e.bindFramebuffer(e.FRAMEBUFFER, i.fbo), e.readPixels(0, 0, this.readColumns, this.readRows, e.RGBA, e.UNSIGNED_BYTE, this.rawBuffer);
    for (let e = 0; e < this.pixelBuffer.length; e++) this.pixelBuffer[e] = (this.rawBuffer[4 * e] + this.rawBuffer[4 * e + 1] / 255) / 255;
    return this.pixelBuffer;
  }
  destroy() {
    let e = this.gl;
    this.deleteTargets(), this.programs.forEach(({
      program: t
    }) => e.deleteProgram(t)), this.programs.length = 0, e.deleteBuffer(this.quadVertexBuffer), e.deleteBuffer(this.quadIndexBuffer), this.quadVertexBuffer = null, this.quadIndexBuffer = null;
  }
  requireTarget(e) {
    if (!e) throw Error("The fluid simulation has not been sized.");
    return e;
  }
  blit(e) {
    let t = this.gl;
    t.bindBuffer(t.ARRAY_BUFFER, this.quadVertexBuffer), t.bindBuffer(t.ELEMENT_ARRAY_BUFFER, this.quadIndexBuffer), t.vertexAttribPointer(0, 2, t.FLOAT, !1, 0, 0), t.enableVertexAttribArray(0), e ? (t.viewport(0, 0, e.width, e.height), t.bindFramebuffer(t.FRAMEBUFFER, e.fbo)) : (t.viewport(0, 0, t.drawingBufferWidth, t.drawingBufferHeight), t.bindFramebuffer(t.FRAMEBUFFER, null)), t.drawElements(t.TRIANGLES, 6, t.UNSIGNED_SHORT, 0);
  }
  createFramebuffer(e, t, i = this.gl.FLOAT) {
    let r = this.gl,
      s = r.RGBA,
      a = r.createTexture(),
      o = r.createFramebuffer();
    if (!a || !o) throw r.deleteTexture(a), r.deleteFramebuffer(o), Error("Unable to create a framebuffer.");
    if (r.activeTexture(r.TEXTURE0), r.bindTexture(r.TEXTURE_2D, a), r.texParameteri(r.TEXTURE_2D, r.TEXTURE_MIN_FILTER, r.NEAREST), r.texParameteri(r.TEXTURE_2D, r.TEXTURE_MAG_FILTER, r.NEAREST), r.texParameteri(r.TEXTURE_2D, r.TEXTURE_WRAP_S, r.CLAMP_TO_EDGE), r.texParameteri(r.TEXTURE_2D, r.TEXTURE_WRAP_T, r.CLAMP_TO_EDGE), r.texImage2D(r.TEXTURE_2D, 0, s, e, t, 0, s, i, null), r.bindFramebuffer(r.FRAMEBUFFER, o), r.framebufferTexture2D(r.FRAMEBUFFER, r.COLOR_ATTACHMENT0, r.TEXTURE_2D, a, 0), r.checkFramebufferStatus(r.FRAMEBUFFER) !== r.FRAMEBUFFER_COMPLETE) throw r.deleteFramebuffer(o), r.deleteTexture(a), Error("The device cannot render the required WebGL framebuffer format.");
    return r.viewport(0, 0, e, t), r.clear(r.COLOR_BUFFER_BIT), {
      fbo: o,
      texture: a,
      width: e,
      height: t,
      attach: e => (r.activeTexture(r.TEXTURE0 + e), r.bindTexture(r.TEXTURE_2D, a), e)
    };
  }
  createDoubleFramebuffer(e, t) {
    let i,
      r = this.createFramebuffer(e, t);
    try {
      i = this.createFramebuffer(e, t);
    } catch (e) {
      throw this.deleteFramebuffer(r), e;
    }
    return {
      width: e,
      height: t,
      texelSizeX: 1 / e,
      texelSizeY: 1 / t,
      read: () => r,
      write: () => i,
      swap: () => {
        [r, i] = [i, r];
      },
      buffers: () => [r, i]
    };
  }
  createReadbackFramebuffer(e, t) {
    return this.createFramebuffer(e, t, this.gl.UNSIGNED_BYTE);
  }
  deleteFramebuffer(e) {
    e && (this.gl.deleteTexture(e.texture), this.gl.deleteFramebuffer(e.fbo));
  }
  deleteDoubleFramebuffer(e) {
    e?.buffers().forEach(e => this.deleteFramebuffer(e));
  }
  deleteTargets() {
    this.deleteDoubleFramebuffer(this.outputColor), this.deleteDoubleFramebuffer(this.velocity), this.deleteFramebuffer(this.divergence), this.deleteDoubleFramebuffer(this.pressure), this.deleteFramebuffer(this.sample), this.outputColor = void 0, this.velocity = void 0, this.divergence = void 0, this.pressure = void 0, this.sample = void 0;
  }
}
class FrameClock {
  maxDelta;
  last;
  constructor(e = .1) {
    this.maxDelta = e, this.last = 0;
  }
  reset() {
    this.last = 0;
  }
  tick(e) {
    let t = this.last ? Math.min((e - this.last) / 1e3, this.maxDelta) : 1 / 60;
    return this.last = e, t;
  }
}
class PointerInput {
  previous;
  pending;
  enter(e) {
    this.previous = e, this.pending = void 0;
  }
  press(e) {
    this.enter(e), this.pending = {
      ...e,
      dx: 10,
      dy: 10
    };
  }
  move(e, t) {
    this.previous && (this.pending = {
      ...e,
      dx: (this.pending?.dx ?? 0) + (e.x - this.previous.x) * t,
      dy: (this.pending?.dy ?? 0) + (e.y - this.previous.y) * t
    }), this.previous = e;
  }
  consume() {
    let e = this.pending;
    return this.pending = void 0, e;
  }
  reset() {
    this.previous = void 0, this.pending = void 0;
  }
}
const fontMetrics = {
  MONO_GLYPH_UNITS_PER_EM: 1000,
  MONO_GLYPH_DEFAULT_ADVANCE: 606
};
let automaticPaths = [{
  size: 1,
  phaseOffset: 0,
  speed: 5e-4
}, {
  size: 1.4,
  phaseOffset: 5,
  speed: 15e-5
}];
class FluidBackgroundController {
  settings;
  stage;
  frame;
  canvas;
  grid;
  autoPointer;
  clock;
  pointer;
  automaticPointers;
  simulation;
  layout;
  spans;
  sortedCharacters;
  lastCharacters;
  lastBrightness;
  simulationColumns;
  accumulator;
  animationFrame;
  resizeFrame;
  resizeObserver;
  intersectionObserver;
  isIntersecting;
  reducedMotion;
  initializing;
  failed;
  contextLost;
  simulationTime;
  automaticPointersReady;
  destroyed;
  constructor(e, t) {
    this.settings = t, this.autoPointer = new AutomaticPointerStrength(), this.clock = new FrameClock(), this.pointer = new PointerInput(), this.automaticPointers = [{
      x: 0,
      y: 0
    }, {
      x: 0,
      y: 0
    }], this.spans = [], this.sortedCharacters = [" "], this.lastCharacters = [], this.lastBrightness = new Float32Array(0), this.simulationColumns = 0, this.accumulator = 0, this.animationFrame = 0, this.resizeFrame = 0, this.isIntersecting = !1, this.initializing = !1, this.failed = !1, this.contextLost = !1, this.simulationTime = 0, this.automaticPointersReady = !1, this.destroyed = !1, this.handleContextLost = e => {
      e.preventDefault(), this.contextLost = !0, this.releaseSimulation();
    }, this.handleContextRestored = () => {
      this.contextLost = !1, this.failed = !1, this.updateAnimationState();
    }, this.scheduleGridBuild = () => {
      cancelAnimationFrame(this.resizeFrame), this.resizeFrame = requestAnimationFrame(() => {
        if (!this.destroyed) try {
          this.buildGrid(), this.updateAnimationState();
        } catch (e) {
          this.fail(e);
        }
      });
    }, this.handlePointerEnter = e => {
      e.isPrimary && this.pointer.enter(this.getPointerPosition(e));
    }, this.handlePointerLeave = e => {
      e.isPrimary && this.pointer.reset();
    }, this.handlePointerDown = e => {
      if (!e.isPrimary || !this.shouldAnimate) return;
      let t = this.getPointerPosition(e);
      this.pointer.press(t), this.autoPointer.notifyInput(performance.now());
    }, this.handlePointerMove = e => {
      if (!e.isPrimary || !this.shouldAnimate) return;
      let t = this.getPointerPosition(e),
        i = "touch" === e.pointerType ? 1.6 : 1;
      this.pointer.move(t, this.settings.swirl * i), this.autoPointer.notifyInput(performance.now());
    }, this.updateAnimationState = () => {
      if (!this.destroyed) {
        if (cancelAnimationFrame(this.animationFrame), this.animationFrame = 0, this.grid.style.visibility = this.reducedMotion?.matches ? "hidden" : "", !this.shouldAnimate) {
          this.pointer.reset(), this.accumulator = 0;
          return;
        }
        if (!this.simulation && !this.initializing) return void this.initialize();
        this.simulation && this.layout && (this.clock.reset(), this.animationFrame = requestAnimationFrame(this.render));
      }
    }, this.render = e => {
      try {
        this.renderFrame(e);
      } catch (e) {
        this.fail(e);
      }
    }, this.stage = e.stage, this.frame = e.frame, this.canvas = e.canvas, this.grid = e.grid;
  }
  start() {
    this.reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)"), this.reducedMotion.addEventListener("change", this.updateAnimationState), this.addEventListeners(), this.resizeObserver = new ResizeObserver(this.scheduleGridBuild), this.resizeObserver.observe(this.stage), this.intersectionObserver = new IntersectionObserver(([e]) => {
      this.isIntersecting = e?.isIntersecting ?? !1, this.updateAnimationState();
    }, {
      rootMargin: "0px"
    }), this.intersectionObserver.observe(this.stage), this.updateAnimationState();
  }
  get shouldAnimate() {
    return !this.destroyed && !this.failed && !this.contextLost && this.isIntersecting && !this.reducedMotion?.matches && "hidden" !== document.visibilityState;
  }
  async initialize() {
    this.initializing = !0;
    try {
      var e, t;
      let i, r;
      if (await document.fonts.ready, !this.shouldAnimate) return;
      this.sortedCharacters = (e = this.settings.chars, t = getComputedStyle(this.stage).fontFamily, (r = (i = document.createElement("canvas")).getContext("2d", {
        willReadFrequently: !0
      })) ? (i.width = 32, i.height = 32, [" ", ...[...new Set(e)].filter(e => " " !== e).map(e => {
        r.fillStyle = "black", r.fillRect(0, 0, 32, 32), r.font = `100 32px ${t}`, r.fillStyle = "white", r.textBaseline = "middle", r.textAlign = "center", r.fillText(e, 16, 16);
        let i = r.getImageData(0, 0, 32, 32).data,
          s = 0;
        for (let e = 0; e < i.length; e += 4) s += i[e];
        return {
          character: e,
          brightness: s
        };
      }).sort((e, t) => e.brightness - t.brightness).map(({
        character: e
      }) => e)]) : [" ", ...new Set(e)]), this.simulation = new FluidSimulation(this.canvas), this.buildGrid();
    } catch (e) {
      this.fail(e);
    } finally {
      this.initializing = !1, this.updateAnimationState();
    }
  }
  releaseSimulation() {
    cancelAnimationFrame(this.animationFrame), this.animationFrame = 0, this.simulation?.destroy(), this.simulation = void 0, this.layout = void 0, this.grid.replaceChildren(), this.spans = [], this.lastCharacters = [], this.lastBrightness = new Float32Array(0), this.pointer.reset(), this.automaticPointersReady = !1;
  }
  fail(e) {
    this.failed = !0, this.releaseSimulation(), console.warn("MonoSummary ASCII background could not start or continue.", e);
  }
  handleContextLost;
  handleContextRestored;
  destroy() {
    this.destroyed = !0, cancelAnimationFrame(this.animationFrame), cancelAnimationFrame(this.resizeFrame), this.resizeObserver?.disconnect(), this.intersectionObserver?.disconnect(), this.reducedMotion?.removeEventListener("change", this.updateAnimationState), this.removeEventListeners(), this.releaseSimulation();
  }
  scheduleGridBuild;
  buildGrid() {
    let e = this.simulation;
    if (!e || !this.stage.clientWidth || !this.stage.clientHeight) return;
    let t = ((e, t, r, s) => {
      let a,
        o,
        n,
        {
          cellWidth: h,
          cellHeight: u,
          fontSize: l
        } = (a = s.size, o = Math.round(s.size / s.ratio), n = a * fontMetrics.MONO_GLYPH_UNITS_PER_EM / fontMetrics.MONO_GLYPH_DEFAULT_ADVANCE * s.fontScale, {
          cellWidth: a,
          cellHeight: o,
          fontSize: n
        }),
        d = r >= layoutSettings.desktopBreakpoint ? 0 : (e => {
          let {
              mobileSafeZone: t,
              mobileWideBreakpoint: r,
              mobileWideSafeZone: s,
              mobileContainerStep: a
            } = layoutSettings,
            o = Math.floor(Math.max(0, e - (e >= r ? s : t)) / a) * a;
          return (e - o) / 2 - .5;
        })(r),
        m = d - Math.ceil(d / h) * h,
        c = Math.max(1, Math.ceil((e - m) / h)),
        f = Math.max(1, Math.ceil(t / u));
      return {
        cellWidth: h,
        cellHeight: u,
        fontSize: l,
        columns: c,
        rows: f,
        offsetX: m,
        width: c * h,
        height: f * u
      };
    })(this.stage.clientWidth, this.stage.clientHeight, window.innerWidth, this.settings.grid);
    if (this.frame.style.left = `${t.offsetX}px`, this.layout && this.layout.columns === t.columns && this.layout.rows === t.rows) {
      this.layout = t;
      return;
    }
    this.layout = t;
    let {
      columns: r,
      rows: s,
      cellWidth: a,
      cellHeight: o,
      fontSize: n,
      width: h,
      height: u
    } = t;
    this.frame.style.width = `${h}px`, this.frame.style.height = `${u}px`, this.canvas.width = r, this.canvas.height = s, this.grid.style.gridTemplateColumns = `repeat(${r}, ${a}px)`, this.grid.style.gridTemplateRows = `repeat(${s}, ${o}px)`, this.grid.style.fontSize = `${n}px`, this.grid.style.setProperty("--mono-summary-cell-overflow", this.settings.grid.clipCells ? "hidden" : "visible");
    let l = document.createDocumentFragment(),
      d = r * s;
    this.spans = Array(d), this.lastCharacters = Array(d).fill(""), this.lastBrightness = new Float32Array(d), this.lastBrightness.fill(-1);
    for (let e = 0; e < d; e++) {
      let t = document.createElement("span");
      t.textContent = " ", this.spans[e] = t, l.appendChild(t);
    }
    this.grid.replaceChildren(l), this.simulationColumns = r;
    let m = Math.max(1, Math.round(this.simulationColumns * u / h));
    e.resize(this.simulationColumns, m, r, s), this.accumulator = 0, this.clock.reset(), this.pointer.reset(), this.automaticPointersReady = !1;
  }
  addEventListeners() {
    this.stage.addEventListener("pointerenter", this.handlePointerEnter), this.stage.addEventListener("pointerleave", this.handlePointerLeave), this.stage.addEventListener("pointercancel", this.handlePointerLeave), this.stage.addEventListener("pointerdown", this.handlePointerDown), this.stage.addEventListener("pointermove", this.handlePointerMove), document.addEventListener("visibilitychange", this.updateAnimationState), this.canvas.addEventListener("webglcontextlost", this.handleContextLost), this.canvas.addEventListener("webglcontextrestored", this.handleContextRestored);
  }
  removeEventListeners() {
    this.stage.removeEventListener("pointerenter", this.handlePointerEnter), this.stage.removeEventListener("pointerleave", this.handlePointerLeave), this.stage.removeEventListener("pointercancel", this.handlePointerLeave), this.stage.removeEventListener("pointerdown", this.handlePointerDown), this.stage.removeEventListener("pointermove", this.handlePointerMove), document.removeEventListener("visibilitychange", this.updateAnimationState), this.canvas.removeEventListener("webglcontextlost", this.handleContextLost), this.canvas.removeEventListener("webglcontextrestored", this.handleContextRestored);
  }
  getPointerPosition(e) {
    let t = this.canvas.getBoundingClientRect();
    return {
      x: e.clientX - t.left,
      y: e.clientY - t.top
    };
  }
  handlePointerEnter;
  handlePointerLeave;
  handlePointerDown;
  handlePointerMove;
  updateAnimationState;
  render;
  renderFrame(e) {
    let t = this.simulation;
    if (!t || !this.layout || !this.shouldAnimate) return;
    let i = this.clock.tick(e);
    this.accumulator += i;
    let s = Math.floor(this.accumulator / simulationSettings.step);
    s > simulationSettings.maxSteps ? (s = simulationSettings.maxSteps, this.accumulator = 0) : this.accumulator -= s * simulationSettings.step;
    let a = s > 0 ? 1 / s : 0,
      o = s > 0 ? this.pointer.consume() : void 0;
    for (let i = 0; i < s; i++) o && this.splat(o.x, o.y, o.dx * a, o.dy * a, 1), this.updateAutomaticPointer(e, simulationSettings.step), t.step({
      dt: simulationSettings.step,
      velocityDissipation: this.settings.flowFade,
      dyeDissipation: this.settings.inkOut,
      pressureIterations: simulationSettings.pressureIterations
    });
    s > 0 && this.updateCharacters(t.readBrightness()), this.animationFrame = requestAnimationFrame(this.render);
  }
  splat(e, t, i, r, s, a = 1) {
    let o = this.simulation,
      n = this.layout;
    if (!o || !n) return;
    let h = 2 * this.simulationColumns / n.width;
    o.splat(e / n.width, 1 - t / n.height, i * s * h, -r * s * h, {
      radius: this.settings.brushSize * a / n.height,
      aspectRatio: n.width / n.height,
      colorStrength: s * this.settings.inkIn
    });
  }
  updateAutomaticPointer(e, t) {
    let i = this.autoPointer.update(e, t, simulationSettings.autoPointer);
    if (!i || !this.layout) {
      this.automaticPointersReady = !1;
      return;
    }
    this.simulationTime += 1e3 * t, automaticPaths.forEach((e, t) => {
      let r = this.automaticPointers[t],
        s = this.getAutomaticPosition(this.simulationTime, e),
        a = r.x,
        o = r.y;
      r.x = s.x * this.layout.width, r.y = s.y * this.layout.height;
      let n = 1 + Math.sin(4e-4 * this.simulationTime + t * Math.PI),
        h = .3 * i.strength * n;
      this.splat(r.x, r.y, this.automaticPointersReady ? this.settings.swirl * (r.x - a) : 0, this.automaticPointersReady ? this.settings.swirl * (r.y - o) : 0, h, e.size);
    }), this.automaticPointersReady = !0;
  }
  getAutomaticPosition(e, t) {
    let i = t.speed * e + t.phaseOffset;
    return {
      x: .5 + .5 * Math.cos(i) * Math.sin(2 * i + 2),
      y: .5 + .5 * Math.sin(i) * Math.cos(3 * i)
    };
  }
  updateCharacters(e) {
    let t = this.layout;
    if (!t) return;
    let i = this.sortedCharacters.length;
    for (let r = 0; r < t.rows; r++) {
      let s = t.rows - 1 - r;
      for (let a = 0; a < t.columns; a++) {
        let o = r * t.columns + a,
          n = Math.min(1, e[s * t.columns + a]),
          h = Math.min(i - 1, Math.floor(n * (i - 1)));
        if (h > 0 && Math.abs(n - this.lastBrightness[o]) < this.settings.brightnessThreshold) continue;
        let u = this.sortedCharacters[h];
        u !== this.lastCharacters[o] && (this.spans[o].textContent = u, this.lastCharacters[o] = u), this.lastBrightness[o] = n;
      }
    }
  }
}
export function startFluidBackground(elements) {
  const controller = new FluidBackgroundController(elements, settings);
  try {
    controller.start();
  } catch (error) {
    controller.destroy();
    throw error;
  }
  return () => controller.destroy();
}
