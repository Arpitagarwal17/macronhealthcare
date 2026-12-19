import type {Driver, MotionEvent, Playback, Pose, StageFrame, StageSize} from "./stageMotion";

export function startWorkerStage(host:HTMLElement, size:StageSize, pose:Pose, playback:Playback,
  present:(frame:StageFrame)=>void, fallback:()=>void):Driver|undefined {
  if(!window.Worker || !window.OffscreenCanvas || !window.createImageBitmap ||
    !HTMLCanvasElement.prototype.transferControlToOffscreen)return;
  // Leave the original canvas available for a browser without worker WebGL.
  const canvas = document.createElement("canvas");
  canvas.className = "pc-main";
  canvas.setAttribute("aria-hidden","true");
  let worker:Worker, surface:OffscreenCanvas;
  try {
    surface = canvas.transferControlToOffscreen();
    worker = new Worker(new URL("./stageRenderer.worker.ts",import.meta.url),{name:"macron-carousel"});
  } catch {return;}
  host.append(canvas);
  let disposed = false;
  function dispose() {
    if(disposed)return;
    disposed = true;
    worker.terminate();
    canvas.remove();
  }
  function fail() {
    if(disposed)return;
    dispose();
    fallback();
  }
  worker.onerror = fail;
  worker.onmessageerror = fail;
  worker.onmessage = ({data}) => {
    if(disposed)return;
    if(data.type === "fallback")return fail();
    if(data.type === "frame")present(data.frame);
  };
  try {
    worker.postMessage({type:"init",canvas:surface,size,pose,playback},[surface]);
  } catch {
    dispose();
    return;
  }
  return {
    send(event:MotionEvent){if(!disposed)worker.postMessage(event);},
    dispose,
  };
}
