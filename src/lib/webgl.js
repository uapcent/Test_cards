// Whether this browser can draw 3D, found out once and without loading the 3D library
let answer = null;
export function canDraw3D() {
  if (answer === null) {
    const context = document.createElement("canvas").getContext("webgl2");
    answer = !!context;
    context?.getExtension("WEBGL_lose_context")?.loseContext();
  }
  return answer;
}

// The same without trying, which takes a fifth of a second: for whoever tries it anyway and shows a picture if it fails
export const mayDraw3D = () => answer ?? "WebGL2RenderingContext" in window;
// and what they found out
export const cannotDraw3D = () => void (answer = false);
