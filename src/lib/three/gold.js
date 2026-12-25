// A figure cast in gold, for the build of a Gold card.
import * as THREE from "three";

const GOLD = new THREE.Color("#ffb524");
// how dark a black piece or print is, next to a white one: still gold, but the face can be read
const DARKEST = 0.2;

// The colour of each point, print included, only decides how light the gold is there
const IN_GOLD = /* glsl */ `
  #include <color_fragment>
  float shade = sqrt(dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722)));
  diffuseColor.rgb = gold * mix(${DARKEST}, 1.0, shade);
`;

function goldOf(material) {
  const gold = material.clone();
  gold.metalness = 0.95;
  gold.roughness = 0.26;
  gold.metalnessMap = gold.roughnessMap = null;
  gold.emissive?.set(0);
  gold.onBeforeCompile = shader => {
    shader.uniforms.gold = { value: GOLD };
    shader.fragmentShader = `uniform vec3 gold;\n${shader.fragmentShader.replace("#include <color_fragment>", IN_GOLD)}`;
  };
  gold.customProgramCacheKey = () => "gold";
  return gold;
}

// Metal shows what is around it, and in the room an ordinary figure stands in it would look dull
const AROUND = 1.15;

// The loaded models are shared, so the figure gets materials of its own
export function gild(figure, stage) {
  stage.scene.environmentIntensity = AROUND;
  const made = new Map();
  const swap = material => {
    if (!made.has(material)) made.set(material, goldOf(material));
    return made.get(material);
  };
  figure.root.traverse(node => {
    if (node.isMesh) node.material = Array.isArray(node.material) ? node.material.map(swap) : swap(node.material);
  });
  return figure;
}
