// Écran des caissons lumineux : un bruit qui coule lentement (fbm déformé), teinté du bleu ou du rouge
// des illustrations Gradium, sur fond blanc rétroéclairé. Valeurs > 1 : le caisson « brille » (bloom).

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
uniform vec3 uTint;
uniform float uSeed;
uniform vec2 uAspect;
uniform float uMode;
uniform float uLevel; // volume du son en direct (0 si coupé)
varying vec2 vUv;

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
}
float fbm(vec2 p) {
  float v = 0.0, a = 0.5;
  for (int i = 0; i < 4; i++) { v += a * noise(p); p = p * 2.03 + 17.1; a *= 0.5; }
  return v;
}

// 0 = volutes fluides (bruit déformé), 1 = courbes de niveau, 2 = lignes d'oscilloscope empilées
void main() {
  vec2 p = (vUv - 0.5) * uAspect * 1.5 + uSeed;
  float t = uTime * 0.08;
  float ink;
  if (uMode < 0.5) {
    vec2 q = vec2(fbm(p + vec2(0.0, t)), fbm(p + vec2(5.2, -t * 0.7)));
    vec2 r = vec2(fbm(p + 3.0 * q + vec2(1.7, 9.2) + t * 0.6), fbm(p + 3.0 * q + vec2(8.3, 2.8) - t * 0.4));
    float n = fbm(p + 3.5 * r);
    float lines = smoothstep(0.06, 0.0, abs(fract(n * 9.0) - 0.5) - 0.38);
    ink = smoothstep(0.42, 0.78, n) * 0.85 + lines * 0.35 * smoothstep(0.3, 0.6, n);
  } else if (uMode < 1.5) {
    // relief qui respire, tracé en lignes fines comme une carte topographique
    float n = fbm(p * 0.9 + vec2(t * 0.5, -t * 0.3) + 0.6 * fbm(p * 1.3 - t * 0.4));
    float k = n * 14.0;
    float w = fwidth(k);
    float line = 1.0 - smoothstep(0.0, w * 1.6, abs(fract(k) - 0.5) - 0.5 + w * 1.2);
    float major = 1.0 - smoothstep(0.0, w * 2.2, abs(fract(k / 5.0) - 0.5) - 0.5 + w * 2.0);
    ink = max(line * 0.75, major) + smoothstep(0.55, 0.8, n) * 0.18;
  } else {
    // pile de signaux horizontaux, chacun déformé par le bruit (un spectre qui défile)
    float rows = 26.0;
    float row = floor(vUv.y * rows);
    float y = fract(vUv.y * rows);
    float env = smoothstep(0.0, 0.35, vUv.x) * smoothstep(1.0, 0.65, vUv.x);
    float amp = fbm(vec2(vUv.x * 4.0 - t * 2.5, row * 0.37 + uSeed)) - 0.35;
    float sig = 0.5 + amp * 1.6 * env * sin(vUv.x * 60.0 + row + t * 6.0);
    float d = abs(y - sig);
    ink = 1.0 - smoothstep(0.03, 0.09, d);
  }
  // avec le son, l'encre se renforce et l'écran pulse un peu plus fort
  ink = clamp(ink * (1.0 + uLevel * 1.2), 0.0, 1.0);
  vec3 paper = vec3(1.18, 1.19, 1.22) * (1.0 + uLevel * 0.25);
  vec3 col = mix(paper, uTint * (1.15 + uLevel * 0.6), ink);
  float vig = smoothstep(1.1, 0.2, length(vUv - 0.5) * 1.6);
  gl_FragColor = vec4(col * mix(0.82, 1.0, vig), 1.0);
}
`

export function noiseMaterial(tint: string, seed: number, aspect: number, mode: 0 | 1 | 2) {
  return new THREE.ShaderMaterial({
    vertexShader: vertex,
    fragmentShader: fragment,
    uniforms: {
      uTime: { value: 0 },
      uTint: { value: new THREE.Color(tint) },
      uSeed: { value: seed },
      uAspect: { value: new THREE.Vector2(aspect, 1) },
      uMode: { value: mode },
      uLevel: { value: 0 },
    },
    toneMapped: false,
  })
}
