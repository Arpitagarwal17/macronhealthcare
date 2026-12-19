// Keep pointer input and animation timing in Stage. The worker renders only the
// most recent requested frame and reports its projected product bounds.
export type StageArt = {
  draw: (turn: number, spins: number[]) => number[][];
  dispose: () => void;
  frameDegrees?: number;
};

export function startWorkerStage(
  host: HTMLElement,
  model: {turn: number; spins: number[]; boxes: number[][]},
  install: (scene: StageArt) => void,
  fallback: () => void,
) {
  if (!window.Worker || !window.OffscreenCanvas || !window.createImageBitmap ||
      !HTMLCanvasElement.prototype.transferControlToOffscreen) return;

  // Transfer a separate surface. If worker WebGL isn't supported, the original
  // canvas remains available for the existing renderer and turntable.
  const canvas = document.createElement("canvas");
  canvas.className = "pc-main";
  canvas.setAttribute("aria-hidden", "true");
  let worker: Worker;
  let surface: OffscreenCanvas;
  try {
    surface = canvas.transferControlToOffscreen();
    worker = new Worker("/care/stage-worker.js?v=2", {name:"Macron product display"});
  } catch {
    return;
  }
  host.append(canvas);
  let disposed = false, installed = false, busy = false, queued = false;
  let width = host.clientWidth, height = host.clientHeight;
  const size = new ResizeObserver(([entry]) => {
    width = Math.round(entry.contentRect.width);
    height = Math.round(entry.contentRect.height);
    if (installed) request();
  });
  size.observe(host);
  function dispose() {
    if (disposed) return;
    disposed = true;
    size.disconnect();
    worker.terminate();
    canvas.remove();
  }
  function fail() {
    if (disposed) return;
    dispose();
    fallback();
  }
  function request() {
    if (disposed) return;
    if (busy) { queued = true; return; }
    busy = true;
    worker.postMessage({
      type:"draw", width, height, ratio:window.devicePixelRatio,
      turn:model.turn, spins:model.spins,
    });
  }
  worker.onerror = fail;
  worker.onmessageerror = fail;
  worker.onmessage = ({data}) => {
    if (disposed) return;
    if (data.type === "fallback") return fail();
    if (data.type === "ready") return request();
    if (data.type !== "frame") return;
    busy = false;
    model.boxes = data.boxes;
    if (!installed) {
      installed = true;
      install({draw: () => {request(); return model.boxes;}, dispose});
    }
    if (queued && !busy) {queued = false; request();}
  };
  try {
    worker.postMessage({type:"init",canvas:surface}, [surface]);
  } catch {
    dispose();
    return;
  }
  return dispose;
}
