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
