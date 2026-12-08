// Le fond lumineux derrière la cloison de verre dépoli : des formes abstraites et floues qui
// dérivent lentement, comme des silhouettes vues à travers le verre. Le flou est « peint » par le
// shader (des taches aux bords très doux), donc il ne coûte aucune passe de flou.

import * as THREE from "three"

const vertex = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`

const fragment = /* glsl */ `
uniform float uTime;
uniform vec2 uSize;
varying vec2 vUv;

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
}
float fbm(vec2 p) {
  float v = 0.0, a = 0.5;
  for (int i = 0; i < 3; i++) { v += a * noise(p); p = p * 2.1 + 9.2; a *= 0.5; }
  return v;
}

// une masse molle : son contour est déformé par du bruit, comme une goutte ou une silhouette
float blob(vec2 p, vec2 c, float r) {
  return r * r / (dot(p - c, p - c) + 0.0001);
}

void main() {
  vec2 p = vUv * uSize; // en mètres sur la cloison
  float t = uTime * 0.22;

  // l'espace lui-même ondule : les masses se gonflent, s'étirent, se rejoignent et se séparent
  vec2 warp = vec2(fbm(p * 0.9 + vec2(t * 0.5, 0.0)), fbm(p * 0.9 + vec2(4.3, -t * 0.4))) - 0.5;
  vec2 q = p + warp * 0.9;

  // fond rétroéclairé : plus clair en haut
  vec3 col = mix(vec3(0.78, 0.8, 0.84), vec3(0.92, 0.93, 0.95), smoothstep(0.0, 1.0, vUv.y));

  // « métaballes » blanches et lumineuses : un champ de masses qui fusionnent, contour très flou
  float f = 0.0;
  f += blob(q, vec2(0.7 + sin(t * 0.9) * 0.5, 1.3 + sin(t * 0.6 + 1.0) * 0.5), 0.32);
  f += blob(q, vec2(1.4 + sin(t * 0.7 + 2.0) * 0.6, 0.8 + cos(t * 0.5) * 0.4), 0.26);
  f += blob(q, vec2(2.3 + cos(t * 0.6 + 4.0) * 0.7, 1.6 + sin(t * 0.8) * 0.5), 0.36);
  f += blob(q, vec2(3.0 + sin(t * 0.5 + 5.0) * 0.4, 0.9 + sin(t * 0.9 + 3.0) * 0.5), 0.24);
  f += blob(q, vec2(1.9 + sin(t * 0.4 + 1.0) * 0.9, 2.2 + cos(t * 0.7 + 2.0) * 0.25), 0.2);
  float g = smoothstep(0.35, 1.6, f);
  col = mix(col, vec3(1.3, 1.31, 1.33), g * 0.85);

  // deux halos de couleur, le bleu et le rouge des illustrations, déformés de la même façon
  float b = blob(q, vec2(1.0 + sin(t * 0.4 + 0.5) * 0.8, 1.9 + cos(t * 0.45) * 0.4), 0.38);
  float r = blob(q, vec2(2.6 + cos(t * 0.35 + 1.5) * 0.7, 0.9 + sin(t * 0.5 + 2.0) * 0.4), 0.32);
  col = mix(col, vec3(0.55, 0.65, 1.05), smoothstep(0.25, 1.4, b) * 0.75);
  col = mix(col, vec3(1.05, 0.62, 0.6), smoothstep(0.25, 1.4, r) * 0.6);

  gl_FragColor = vec4(col, 1.0);
}
`

export function blurShapesMaterial(width: number, height: number) {
  return new THREE.ShaderMaterial({
    vertexShader: vertex,
    fragmentShader: fragment,
    uniforms: { uTime: { value: 0 }, uSize: { value: new THREE.Vector2(width, height) } },
    toneMapped: false,
  })
}
