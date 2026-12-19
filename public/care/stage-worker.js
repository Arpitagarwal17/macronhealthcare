// Run the same three.js scene as the main-thread fallback. Keep its geometry,
// lighting, pixel ratio, projection and hit testing in one implementation.
// The bundled renderer needs a canvas factory and load events for its WebP maps.
function newCanvas() {
  const canvas = new OffscreenCanvas(1, 1);
  canvas.style = {};
  return canvas;
}

function textureCanvas() {
  const image = newCanvas();
  Object.defineProperty(image, "src", {
    set(path) {
      const load = async () => {
        let bytes;
        const prefix = "data:image/png;base64,";
        if (path.startsWith(prefix)) {
          // The bottle includes a small PNG inside its JSON. Decode it here
          // instead of treating its data URL as a network connection.
          const raw = atob(path.slice(prefix.length));
          bytes = new Blob([Uint8Array.from(raw, char => char.charCodeAt(0))], {type:"image/png"});
        } else {
          const response = await fetch(path, {mode:"same-origin"});
          if (!response.ok) throw new Error("Texture unavailable");
          bytes = await response.blob();
        }
        const bitmap = await createImageBitmap(bytes);
        try {
          image.width = bitmap.width;
          image.height = bitmap.height;
          image.getContext("2d").drawImage(bitmap, 0, 0);
        } finally {
          bitmap.close();
        }
        image.complete = true;
        image.dispatchEvent(new Event("load"));
      };
      load().catch(() => image.dispatchEvent(new Event("error")));
    },
  });
  return image;
}

// These adapters are local to this dedicated worker. Supplying a canvas rather
// than a raw ImageBitmap keeps WebGL's existing texture orientation and colour.
self.window = self;
self.document = {
  createElement: newCanvas,
  createElementNS: (_, tag) => tag === "img" ? textureCanvas() : newCanvas(),
};
let target, scene;
function failed() {
  self.postMessage({ type: "fallback" });
}
self.onmessage = async ({ data }) => {
  try {
    if (data.type === "init") {
      target = data.canvas;
      if (!target.getContext("webgl2", {
        alpha: true, antialias: true, powerPreference: "high-performance",
      })) return failed();
      target.addEventListener("webglcontextlost", failed);
      importScripts("/care/brands.js");
      scene = await self.macronStage(target);
      self.postMessage({ type: "ready" });
    } else if (data.type === "draw") {
      target.clientWidth = data.width;
      target.clientHeight = data.height;
      self.devicePixelRatio = data.ratio;
      const boxes = scene.draw(data.turn, data.spins);
      self.postMessage({ type: "frame", boxes });
    }
  } catch {
    failed();
  }
};
