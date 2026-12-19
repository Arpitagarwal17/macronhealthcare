import {startMotion, type Driver, type MotionEvent, type Playback, type Pose, type StageArt, type StageSize} from "./stageMotion";

declare function importScripts(...urls:string[]):void;
type Start = {type:"init";canvas:OffscreenCanvas;size:StageSize;pose:Pose;playback:Playback};
type Surface = OffscreenCanvas & {clientWidth?:number;clientHeight?:number};
const scope = self as unknown as {
  postMessage:(message:unknown)=>void;
  onmessage:(event:MessageEvent<Start|MotionEvent>)=>void;
  macronStage:(target:OffscreenCanvas)=>Promise<StageArt>;
  devicePixelRatio:number;
};
// Start both product transfers while Three loads. The original files and
// mapped images stay untouched. Consume each decoded texture only once.
const images = new Map<string,Promise<ImageBitmap>>();
function loadImage(path:string) {
  const image = fetch(path,{mode:"same-origin"}).then(r=>{
    if(!r.ok)throw Error("Texture unavailable");
    return r.blob();
  }).then(blob=>createImageBitmap(blob));
  images.set(path,image);
  image.catch(()=>images.delete(path));
  return image;
}
function prepareAssets(){
  const assets = new Map();
  for(const name of ["hepta","lycron-stage"]){
    const json = fetch("/care/"+name+".json").then(r=>r.json()).then(data=>{
      for(const {url} of data.images){
        if(!url.startsWith("/packs/"))continue;
        const path=url.endsWith(".webp")?"/care/maps/"+url.split("/").pop():url;
        if(!images.has(path))loadImage(path);
      }
      return data;
    });
    const bin = fetch("/care/"+name+".bin").then(r=>r.arrayBuffer());
    const model = Promise.all([json,bin]);
    model.catch(()=>assets.delete(name));
    assets.set(name,model);
  }
  Object.assign(self,{macronAssets:assets});
}
function makeCanvas() {
  return Object.assign(new OffscreenCanvas(1,1),{style:{}});
}
// Three's image loader expects load events, plus a canvas for its maps.
// The 2D copy preserves WebGL's texture orientation and colour settings.
function textureCanvas() {
  const image = makeCanvas();
  Object.defineProperty(image,"src",{set(path:string) {
    async function decode() {
      const prefix = "data:image/png;base64,";
      let bitmap:ImageBitmap;
      if (path.startsWith(prefix)) {
        const raw = atob(path.slice(prefix.length));
        bitmap = await createImageBitmap(new Blob([Uint8Array.from(raw,c=>c.charCodeAt(0))],{type:"image/png"}));
      } else {
        const image = images.get(path)??loadImage(path);
        images.delete(path);
        bitmap = await image;
      }
      try {
        image.width = bitmap.width;
        image.height = bitmap.height;
        image.getContext("2d")!.drawImage(bitmap,0,0);
      } finally { bitmap.close(); }
      Object.assign(image,{complete:true});
      image.dispatchEvent(new Event("load"));
    }
    decode().catch(()=>image.dispatchEvent(new Event("error")));
  }});
  return image;
}

let stage:Driver|undefined, surface:Surface;
const pending:MotionEvent[]=[];
const fail = () => scope.postMessage({type:"fallback"});
function size(next:StageSize) {
  surface.clientWidth = next.width;
  surface.clientHeight = next.height;
  scope.devicePixelRatio = next.ratio;
}
// Finish the expensive texture uploads and driver work behind the poster.
// Poll on display ticks, never block the browser with a synchronous gl.finish.
async function prime(gl:WebGL2RenderingContext, art:StageArt, pose:Pose) {
  art.draw(pose.turn,pose.spins);
  const fence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);
  if(!fence)return;
  gl.flush();
  try {
    for(let i=0;i<60;i++){
      await new Promise<number>(resolve=>requestAnimationFrame(resolve));
      if(gl.clientWaitSync(fence,0,0)!==gl.TIMEOUT_EXPIRED)break;
    }
  } finally { gl.deleteSync(fence); }
}
scope.onmessage = async ({data}) => {
  try {
    if (data.type !== "init") {
      if(data.type === "resize")size(data.value);
      if(stage)stage.send(data);
      else pending.push(data);
      return;
    }
    surface = data.canvas;
    size(data.size);
    const gl=surface.getContext("webgl2",{
      alpha:true,antialias:true,powerPreference:"high-performance",
    });
    if(!gl||typeof requestAnimationFrame !== "function")return fail();
    surface.addEventListener("webglcontextlost",fail);
    Object.assign(self,{window:self,document:{
      createElement:makeCanvas,
      createElementNS:(_:string,tag:string)=>tag==="img"?textureCanvas():makeCanvas,
    }});
    prepareAssets();
    importScripts("/care/brands.js?v=3");
    const art = await scope.macronStage(surface);
    Reflect.deleteProperty(self,"macronAssets");
    await prime(gl,art,data.pose);
    stage = startMotion(art,data.pose,data.playback,frame=>scope.postMessage({type:"frame",frame}),fail);
    for(const event of pending)stage.send(event);
    pending.length=0;
  } catch {fail();}
};
