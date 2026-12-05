const url = 'ws://127.0.0.1:8765';

export type RedCornerTurnResult = 'turned' | 'chained' | 'queued' | 'busy' | 'first-page' | 'last-page';

export const redCornerOutcomes: Record<RedCornerTurnResult, string> = {
  turned: '已开始翻页',
  chained: '已接续叠飞',
  queued: '已排队，待当前翻页结束',
  busy: '翻页繁忙，未接收',
  'first-page': '已在封面',
  'last-page': '已在封底',
};

export function supportsRedCornerBridge() {
  return location.protocol === 'file:' || ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
}

export function connectRedCornerTracker(
  turn: (direction: -1 | 1) => RedCornerTurnResult,
  setStatus: (status: string) => void,
) {
  if (!supportsRedCornerBridge()) {
    setStatus('四角红点需通过本机网页或离线文件使用');
    return () => {};
  }

  let stopped = false;
  let socket: WebSocket | undefined;
  let retry = 0;

  function connect() {
    setStatus('正在连接本机红点识别程序');
    const connection = new WebSocket(url);
    socket = connection;
    connection.onopen = () => {
      if (!stopped) setStatus('红点识别已连接 · 如需校准，在 OpenCV 窗口按 C');
    };
    connection.onmessage = ({data}) => {
      if (stopped || document.hidden) return;
      if (data !== 'next' && data !== 'prev') return;
      const next = data === 'next';
      const outcome = redCornerOutcomes[turn(next ? 1 : -1)];
      setStatus(`收到${next ? '下一页' : '上一页'} · ${outcome}`);
    };
    connection.onclose = () => {
      if (stopped) return;
      setStatus('等待红点程序 · 双击 Start Red Corner Camera 启动');
      retry = window.setTimeout(connect, 1500);
    };
  }

  connect();
  return () => {
    stopped = true;
    clearTimeout(retry);
    socket?.close();
  };
}
