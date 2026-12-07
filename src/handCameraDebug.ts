import type {Marker, MarkerPair, Point} from './physicalPage';
import {pageLuma, type LumaFrame} from './pageEdge';
import {bookStartTop, type BookRegion} from './bookRegion';
import {supportsRedCornerBridge} from './redCornerBridge';
import {defaultRedCornerSettings, redCornerRadii, type RedCornerSettings} from './redCornerTracker';

type Landmark = {x: number; y: number};
type DiagnosticFrame = {
  bitmap: ImageBitmap;
  hand?: Landmark[];
  otherHands?: Landmark[][];
  pinching?: boolean;
  markers?: Marker[];
  redCorners?: {
    anchors: Point[];
    occupied: boolean[];
    counts: number[];
    trails?: Point[][];
    flightPolygon?: Point[];
  };
  guides?: readonly MarkerPair[];
  outlines?: readonly Point[][];
  paperPoints?: Point[];
  bookRegion?: BookRegion;
  paperStatus?: string;
  gesture?: string;
};

const chains = [
  [0, 1, 2, 3, 4], [0, 5, 6, 7, 8], [5, 9, 10, 11, 12],
  [9, 13, 14, 15, 16], [13, 17, 18, 19, 20], [17, 0],
];
const shortcutWindow = 1000;

export type CameraMode = 'hand' | 'paper';
export type PaperMethod = 'surface' | 'edge' | 'edge-manual' | 'marker' | 'hand-track' | 'red-corners' | 'red-corners-browser';

export function createHandCameraDebug(controls: {
  changeMode: (mode: CameraMode) => void;
  changePaperMethod: (method: PaperMethod) => void;
  captureEdgePose: (pair: MarkerPair, frame: LumaFrame) => void;
  changeDevice: (device: string) => void;
  calibrate: () => void;
  resetCalibration: () => void;
  changeRedDirection: (reverse: boolean) => void;
  changeRedSettings: (settings: RedCornerSettings) => void;
  editRedCorners: (editing: boolean) => void;
  saveRedCorners: (points: Point[]) => boolean;
  onVisibilityChange?: (visible: boolean) => void;
  changeExhibitionEnabled?: (enabled: boolean) => void;
  startExhibitionPreview?: () => void;
}) {
  const panel = document.createElement('aside');
  panel.className = 'hand-camera-debug';
  panel.setAttribute('aria-label', '摄像头调试');
  panel.hidden = true;
  panel.lang = 'zh-Hans';

  const canvas = document.createElement('canvas');
  canvas.width = 320;
  canvas.height = 240;
  canvas.setAttribute('aria-label', '镜像摄像头与手部关键点');
  const context = canvas.getContext('2d');
  const caption = document.createElement('p');
  const buttons = document.createElement('div');
  buttons.className = 'camera-buttons';
  function button(label: string, action: () => void) {
    const result = document.createElement('button');
    result.type = 'button';
    result.textContent = label;
    result.addEventListener('click', action);
    return result;
  }
  let mode: CameraMode = 'hand';
  const handButton = button('手势翻页', () => controls.changeMode('hand'));
  const paperButton = button('实体书翻页', () => controls.changeMode('paper'));
  handButton.setAttribute('aria-pressed', 'true');
  paperButton.setAttribute('aria-pressed', 'false');
  buttons.append(handButton, paperButton);
  const device = document.createElement('select');
  device.setAttribute('aria-label', '摄像头来源');
  device.add(new Option('默认摄像头', ''));
  device.addEventListener('change', () => controls.changeDevice(device.value));
  const calibration = document.createElement('div');
  calibration.className = 'camera-calibration';
  calibration.hidden = true;
  const method = document.createElement('select');
  method.setAttribute('aria-label', '书页识别方式');
  method.add(new Option('无标记 · 单目曲面追踪', 'surface'));
  method.add(new Option('无标记 · 自动识别纸边', 'edge'));
  method.add(new Option('无标记 · 手动校准纸边', 'edge-manual'));
  method.add(new Option('色标 · 跟踪两个色点', 'marker'));
  method.add(new Option('色标 · 四角红点（浏览器）', 'red-corners-browser'));
  if (supportsRedCornerBridge()) method.add(new Option('色标 · 四角红点（OpenCV）', 'red-corners'));
  method.add(new Option('手部轨迹 · 跟随翻页', 'hand-track'));
  method.addEventListener('change', () => controls.changePaperMethod(method.value as PaperMethod));
  const help = document.createElement('p');
  const cornerHint = document.createElement('p');
  cornerHint.hidden = true;
  cornerHint.setAttribute('aria-live', 'polite');
  const actions = document.createElement('div');
  actions.className = 'camera-buttons';
  const capture = button('采集姿态', controls.calibrate);
  const reset = button('重新校准', controls.resetCalibration);
  actions.append(capture, reset);
  const reverseLabel = document.createElement('label');
  const reverse = document.createElement('input');
  reverse.type = 'checkbox';
  reverse.checked = true;
  reverse.addEventListener('change', () => controls.changeRedDirection(reverse.checked));
  reverseLabel.append(reverse, ' 反转翻页方向');
  const redTools = document.createElement('div');
  redTools.className = 'red-corner-tools';
  const redActions = document.createElement('div');
  redActions.className = 'camera-buttons';
  const redHint = document.createElement('p');
  redHint.setAttribute('aria-live', 'polite');
  const cornerNames = ['左上', '左下', '右上', '右下'];
  let settings = {...defaultRedCornerSettings};
  let liveAnchors: Point[] = [];
  let draft: Point[] | undefined;
  let saving = false;
  let drag: {pointer: number; index: number} | undefined;
  const adjust = button('手动调整四角', () => {
    if (!hasFrame) {
      redHint.textContent = '请先等待摄像头预览。';
      return;
    }
    draft = liveAnchors.map(point => ({...point}));
    controls.editRedCorners(true);
    syncRedEditor();
  });
  const save = button('应用四角', () => {
    if (draft?.length !== 4 || !controls.saveRedCorners(draft)) return;
    saving = true;
    syncRedEditor();
    redHint.textContent = '正在检查四个检测范围。';
  });
  const reselect = button('重新点选四角', () => {draft = []; syncRedEditor();});
  const cancel = button('取消调整', () => finishRedEdit());
  redActions.append(adjust, save, reselect, cancel);
  redTools.append(redActions, redHint);
  for (const [key, name, min, max] of [
    ['minS', '最低饱和度', 0, 255], ['minV', '最低亮度', 0, 255], ['radius', '检测半径（像素）', 1, 150],
  ] as const) {
    const label = document.createElement('label');
    const input = document.createElement('input');
    const value = document.createElement('output');
    input.type = 'range';
    input.min = String(min);
    input.max = String(max);
    input.value = String(settings[key]);
    input.setAttribute('aria-label', name);
    value.value = input.value;
    input.addEventListener('input', () => {
      value.value = input.value;
      settings = {...settings, [key]: input.valueAsNumber};
      controls.changeRedSettings(settings);
    });
    label.append(name, input, value);
    redTools.append(label);
  }
  calibration.append(method, help, actions, reverseLabel, redTools, cornerHint);

  const exhibitBox = document.createElement('div');
  exhibitBox.className = 'exhibit-tools';
  const exhibitToggleLabel = document.createElement('label');
  const exhibitToggle = document.createElement('input');
  exhibitToggle.type = 'checkbox';
  exhibitToggle.checked = true;
  exhibitToggle.addEventListener('change', () => controls.changeExhibitionEnabled?.(exhibitToggle.checked));
  exhibitToggleLabel.append(exhibitToggle, ' 展览无人自动翻书（内页 2 分钟）');
  const exhibitRow = document.createElement('div');
  exhibitRow.className = 'camera-buttons';
  const exhibitTest = button('立即预览翻书', () => {
    hide();
    controls.startExhibitionPreview?.();
  });
  exhibitRow.append(exhibitTest);
  const exhibitStatus = document.createElement('p');
  exhibitStatus.className = 'exhibit-status';
  exhibitBox.append(exhibitToggleLabel, exhibitRow, exhibitStatus);

  panel.append(buttons, device, canvas, caption, calibration, exhibitBox);

  let presses = 0, firstPress = 0;
  let status = '等待摄像头';
  let lastGesture: {text: string; until: number} | undefined;
  let hasFrame = false;
  let frozen: {frame: LumaFrame; corners: Point[]} | undefined;

  function syncRedEditor() {
    adjust.hidden = !!draft;
    save.hidden = reselect.hidden = cancel.hidden = !draft;
    save.disabled = saving || draft?.length !== 4;
    cancel.disabled = reselect.disabled = saving;
    capture.disabled = !!draft;
    canvas.classList.toggle('adjusting-red-corners', !!draft);
    redHint.textContent = !draft ? '' : draft.length < 4
      ? `请在预览中点选${cornerNames[draft.length]}红点。`
      : '拖动四个十字对准红点，然后点应用四角。';
  }

  function finishRedEdit() {
    if (draft) controls.editRedCorners(false);
    draft = undefined;
    saving = false;
    drag = undefined;
    syncRedEditor();
  }

  function updateCameraVisibility() {
    const external = mode === 'paper' && method.value === 'red-corners';
    device.hidden = external;
    canvas.hidden = external;
    const red = mode === 'paper' && method.value === 'red-corners-browser';
    reverseLabel.hidden = redTools.hidden = !red;
    panel.classList.toggle('red-corner-panel', red);
    if (!red) {
      finishRedEdit();
      liveAnchors = [];
    }
  }

  function clearFrozen() {
    frozen = undefined;
    cornerHint.hidden = true;
    canvas.classList.remove('picking-page-corners');
    capture.textContent = method.value === 'edge-manual' ? '定格画面'
      : method.value === 'red-corners-browser' ? '校准四个红点' : '采集姿态';
  }

  function dot(p: Point, color: string) {
    if (!context) return;
    context.beginPath();
    context.arc(p.x * canvas.width, p.y * canvas.height, 5, 0, 2 * Math.PI);
    context.strokeStyle = color;
    context.lineWidth = 2;
    context.stroke();
  }

  const previewPoint = (event: PointerEvent) => {
    const rect = canvas.getBoundingClientRect();
    return {
      x: Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width)),
      y: Math.max(0, Math.min(1, (event.clientY - rect.top) / rect.height)),
    };
  };
  canvas.addEventListener('pointerdown', event => {
    if (!draft || saving || event.button !== 0 || drag) return;
    const point = previewPoint(event);
    let index = draft.length;
    if (draft.length < 4) draft.push(point);
    else {
      index = draft.reduce((best, item, candidate) =>
        Math.hypot(item.x - point.x, item.y - point.y) < Math.hypot(draft![best].x - point.x, draft![best].y - point.y)
          ? candidate : best, 0);
      if (Math.hypot(draft[index].x - point.x, draft[index].y - point.y) > .09) return;
    }
    canvas.setPointerCapture(event.pointerId);
    drag = {pointer: event.pointerId, index};
    event.preventDefault();
    syncRedEditor();
  });
  canvas.addEventListener('pointermove', event => {
    if (draft && !saving && drag?.pointer === event.pointerId) draft[drag.index] = previewPoint(event);
  });
  canvas.addEventListener('lostpointercapture', event => {
    if (drag?.pointer === event.pointerId) drag = undefined;
  });

  canvas.addEventListener('click', event => {
    if (!frozen) return;
    const rect = canvas.getBoundingClientRect();
    const point = {x: (event.clientX - rect.left) / rect.width, y: (event.clientY - rect.top) / rect.height};
    const top = frozen.corners[0];
    if (!top) {
      frozen.corners.push(point);
      dot(point, '#fff2b8');
      cornerHint.textContent = '再点同一条纸边的下角。';
      return;
    }
    if (point.y - top.y < .15) {
      cornerHint.textContent = '下角应在上角下方。请点同一条纸边的下角。';
      return;
    }
    const snapshot = frozen.frame;
    clearFrozen();
    controls.captureEdgePose([top, point], snapshot);
  });

  function onKey(event: KeyboardEvent) {
    if (event.repeat) return;
    const target = event.target;
    if (event.defaultPrevented || event.isComposing || event.ctrlKey || event.metaKey || event.altKey ||
        (target instanceof HTMLElement && (target.isContentEditable || target.closest('input,textarea,select') && target !== device && target !== method)) ||
        event.key.toLowerCase() !== 'c') {
      presses = 0;
      return;
    }
    const now = performance.now();
    if (!presses || now - firstPress > shortcutWindow) {
      firstPress = now;
      presses = 0;
    }
    if (++presses !== 3) return;
    presses = 0;
    if (panel.hidden) show();
    else {
      panel.hidden = true;
      finishRedEdit();
      lastGesture = undefined;
      clearFrozen();
      hasFrame = false;
      context?.clearRect(0, 0, canvas.width, canvas.height);
      panel.remove();
      controls.onVisibilityChange?.(false);
    }
  }
  function hide() {
    if (panel.hidden) return;
    panel.hidden = true;
    lastGesture = undefined;
    clearFrozen();
    hasFrame = false;
    context?.clearRect(0, 0, canvas.width, canvas.height);
    panel.remove();
    controls.onVisibilityChange?.(false);
  }
  function show() {
    if (!panel.hidden) return;
    panel.hidden = false;
    caption.textContent = status;
    document.body.append(panel);
    controls.onVisibilityChange?.(true);
  }
  window.addEventListener('keydown', onKey);
  syncRedEditor();

  return {
    get visible() {return !panel.hidden;},
    show,
    hide,
    setExhibitionInfo(enabled: boolean, statusText: string) {
      exhibitToggle.checked = enabled;
      exhibitTest.disabled = mode === 'paper';
      if (exhibitStatus.textContent !== statusText) exhibitStatus.textContent = statusText;
    },
    finishRedCalibration(success: boolean) {
      if (!draft) return;
      if (success) finishRedEdit();
      else {
        saving = false;
        syncRedEditor();
        redHint.textContent = '四个范围需各识别到一个红点。调整后再应用。';
      }
    },
    freezeEdgePose() {
      if (!hasFrame || !context) return false;
      if (frozen) {
        clearFrozen();
        return true;
      }
      frozen = {frame: pageLuma(context.getImageData(0, 0, canvas.width, canvas.height)), corners: []};
      canvas.classList.add('picking-page-corners');
      capture.textContent = '重拍当前姿态';
      cornerHint.hidden = false;
      cornerHint.textContent = '在定格画面依次点纸页外缘的上角、下角。';
      return true;
    },
    clearFrozen,
    setPaperMethod(next: PaperMethod) {
      method.value = next;
      clearFrozen();
      updateCameraVisibility();
    },
    setMode(next: CameraMode) {
      mode = next;
      clearFrozen();
      hasFrame = false;
      const paper = next === 'paper';
      handButton.setAttribute('aria-pressed', String(!paper));
      paperButton.setAttribute('aria-pressed', String(paper));
      calibration.hidden = !paper;
      updateCameraVisibility();
      canvas.setAttribute('aria-label', paper ? '实体书摄像头与跟踪预览' : '镜像摄像头与手部关键点');
    },
    setDevices(devices: MediaDeviceInfo[], selected: string) {
      device.replaceChildren(new Option('默认摄像头', ''), ...devices.map((item, i) =>
        new Option(item.label || `摄像头 ${i + 1}`, item.deviceId)));
      device.value = selected;
    },
    setCalibration(text: string, complete = false) {
      help.textContent = text;
      reset.hidden = method.value === 'hand-track' || method.value === 'red-corners' || method.value === 'red-corners-browser';
      if (method.value === 'red-corners-browser') {
        capture.hidden = false;
        capture.textContent = complete ? '重新校准四个红点' : '校准四个红点';
        return;
      }
      capture.hidden = complete || method.value === 'edge' || method.value === 'surface' || reset.hidden;
    },
    setStatus(text: string) {
      finishRedEdit();
      liveAnchors = [];
      status = text;
      clearFrozen();
      hasFrame = false;
      lastGesture = undefined;
      caption.textContent = status;
      context?.clearRect(0, 0, canvas.width, canvas.height);
    },
    draw({bitmap, hand, otherHands, pinching, gesture, markers, redCorners, guides, outlines, paperPoints, bookRegion, paperStatus}: DiagnosticFrame) {
      if (panel.hidden || frozen) return;
      hasFrame = true;
      const {width, height} = bitmap;
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }
      if (context) {
        if (mode === 'hand') context.setTransform(-1, 0, 0, 1, width, 0);
        context.drawImage(bitmap, 0, 0);
        context.fillStyle = '#A5A9B1';
        for (const points of otherHands ?? []) {
          for (const point of points) {
            context.beginPath();
            context.arc(point.x * width, point.y * height, 2, 0, 2 * Math.PI);
            context.fill();
          }
        }
        if (hand?.length === 21) {
          context.strokeStyle = pinching ? '#FFE2A0' : '#C8AFEC';
          context.lineWidth = 2;
          for (const chain of chains) {
            context.beginPath();
            for (const index of chain) context.lineTo(hand[index].x * width, hand[index].y * height);
            context.stroke();
          }
          for (const [index, point] of hand.entries()) {
            const fingertip = index === 4 || index === 8;
            context.fillStyle = fingertip ? '#FFF0CF' : '#C8AFEC';
            context.beginPath();
            context.arc(point.x * width, point.y * height, fingertip ? 3.5 : 2, 0, 2 * Math.PI);
            context.fill();
          }
        }
        context.resetTransform();
        if (bookRegion) {
          const {left, top, right, bottom} = bookRegion;
          context.strokeStyle = '#FFE2A0';
          context.lineWidth = 1.5;
          context.strokeRect(left * width, top * height, (right - left) * width, (bottom - top) * height);
          context.setLineDash([5, 4]);
          context.beginPath();
          const readerEdge = bookStartTop(bookRegion, true) * height;
          context.moveTo(left * width, top * height);
          context.lineTo(left * width, readerEdge);
          context.lineTo(right * width, readerEdge);
          context.lineTo(right * width, top * height);
          context.stroke();
          context.setLineDash([]);
        }
        if (redCorners) {
          liveAnchors = redCorners.anchors;
          const points = draft ?? liveAnchors;
          if (!draft && redCorners.flightPolygon?.length === 4) {
            const poly = redCorners.flightPolygon;
            context.strokeStyle = 'rgba(130, 185, 255, 0.65)';
            context.lineWidth = 1;
            context.setLineDash([4, 4]);
            context.beginPath();
            context.moveTo(poly[0].x * width, poly[0].y * height);
            for (let i = 1; i < poly.length; i++) context.lineTo(poly[i].x * width, poly[i].y * height);
            context.closePath();
            context.stroke();
            context.setLineDash([]);
          }
          if (!draft && redCorners.trails?.length) {
            context.strokeStyle = '#ffd746';
            context.lineWidth = 2;
            for (const trail of redCorners.trails) {
              if (!trail.length) continue;
              context.beginPath();
              context.moveTo(trail[0].x * width, trail[0].y * height);
              for (let i = 1; i < trail.length; i++) context.lineTo(trail[i].x * width, trail[i].y * height);
              context.stroke();
              const tip = trail[trail.length - 1];
              context.beginPath();
              context.arc(tip.x * width, tip.y * height, 4.5, 0, 2 * Math.PI);
              context.stroke();
            }
          }
          const radii = redCornerRadii(points, width, height, settings.radius);
          points.forEach((point, index) => {
            const x = point.x * width, y = point.y * height;
            const count = draft
              ? markers?.find(mark => Math.hypot(mark.x * width - x, mark.y * height - y) < radii[index])?.area ?? 0
              : redCorners.counts[index] ?? 0;
            const color = (draft ? count > 0 : redCorners.occupied[index]) ? '#acffe0' : '#ffe2a0';
            context.strokeStyle = context.fillStyle = color;
            context.lineWidth = 1.5;
            context.beginPath();
            context.arc(x, y, radii[index], 0, 2 * Math.PI);
            context.moveTo(x - 4, y); context.lineTo(x + 4, y);
            context.moveTo(x, y - 4); context.lineTo(x, y + 4);
            context.stroke();
            context.font = '13px system-ui';
            const labelY = y < 24 ? y + 15 : y - 7;
            context.textAlign = x > width * .68 ? 'right' : 'left';
            const labelX = x + (context.textAlign === 'right' ? -7 : 7);
            context.strokeStyle = '#101015';
            context.lineWidth = 3;
            const label = `${cornerNames[index]} ${count}`;
            context.strokeText(label, labelX, labelY);
            context.fillText(label, labelX, labelY);
          });
          context.textAlign = 'start';
        }
        for (const p of draft?.length || redCorners?.anchors.length ? [] : markers ?? []) {
          context.strokeStyle = '#ff83db';
          context.lineWidth = 2;
          context.beginPath();
          context.arc(p.x * width, p.y * height, 5, 0, 2 * Math.PI);
          context.stroke();
        }
        if (outlines) {
          context.beginPath();
          for (const [start, ...points] of outlines) {
            context.moveTo(start.x * width, start.y * height);
            for (const p of points) context.lineTo(p.x * width, p.y * height);
          }
          context.strokeStyle = '#fff2b8';
          context.lineWidth = 1.5;
          context.stroke();
        }
        if (paperPoints?.length) {
          context.fillStyle = '#A6F0D1';
          context.beginPath();
          for (const p of paperPoints) {
            context.moveTo(p.x * width + 2, p.y * height);
            context.arc(p.x * width, p.y * height, 2, 0, 2 * Math.PI);
          }
          context.fill();
        }
        if (guides && method.value !== 'marker') {
          for (const [top, bottom] of guides) {
            context.beginPath();
            context.moveTo(top.x * width, top.y * height);
            context.lineTo(bottom.x * width, bottom.y * height);
            context.strokeStyle = '#fff2b8';
            context.lineWidth = 1.5;
            context.stroke();
            for (const p of [top, bottom]) {
              context.fillStyle = '#fff2b8';
              context.beginPath();
              context.arc(p.x * width, p.y * height, 2.5, 0, 2 * Math.PI);
              context.fill();
            }
          }
        }
      }
      const now = performance.now();
      if (gesture) lastGesture = {text: gesture, until: now + 650};
      const tracking = pinching && hand ? '捏合中' : hand ? '已识别到手' : '未识别到手';
      const text = paperStatus ?? (lastGesture && now < lastGesture.until ? lastGesture.text : tracking);
      if (caption.textContent !== text) caption.textContent = text;
    },
    destroy() {
      window.removeEventListener('keydown', onKey);
      panel.remove();
    },
  };
}
