import type {Marker, MarkerPair, Point} from './physicalPage';
import {pageLuma, type LumaFrame} from './pageEdge';
import {bookStartTop, type BookRegion} from './bookRegion';
import {supportsRedCornerBridge} from './redCornerBridge';

type Landmark = {x: number; y: number};
type DiagnosticFrame = {
  bitmap: ImageBitmap;
  hand?: Landmark[];
  otherHands?: Landmark[][];
  pinching?: boolean;
  markers?: Marker[];
  redCorners?: {anchors: Point[]; occupied: boolean[]};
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
  calibration.append(method, help, actions, reverseLabel, cornerHint);
  panel.append(buttons, device, canvas, caption, calibration);

  let presses = 0, firstPress = 0;
  let status = '等待摄像头';
  let lastGesture: {text: string; until: number} | undefined;
  let hasFrame = false;
  let frozen: {frame: LumaFrame; corners: Point[]} | undefined;

  function updateCameraVisibility() {
    const external = mode === 'paper' && method.value === 'red-corners';
    device.hidden = external;
    canvas.hidden = external;
    reverseLabel.hidden = method.value !== 'red-corners-browser';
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
      lastGesture = undefined;
      clearFrozen();
      hasFrame = false;
      context?.clearRect(0, 0, canvas.width, canvas.height);
      panel.remove();
    }
  }
  function show() {
    if (!panel.hidden) return;
    panel.hidden = false;
    caption.textContent = status;
    document.body.append(panel);
  }
  window.addEventListener('keydown', onKey);

  return {
    get visible() {return !panel.hidden;},
    show,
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
        redCorners?.anchors.forEach((point, index) => dot(point, redCorners.occupied[index] ? '#acffe0' : '#ffe2a0'));
        for (const p of redCorners?.anchors.length ? [] : markers ?? []) {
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
