// Écrans des caissons lumineux : ils jouent les planches de la collection, sur fond blanc rétroéclairé.
// - mode 0 : une boucle vidéo d'une planche animée (grain de Gabor, spirale de la cochlée) ;
// - mode 1 : la courbe de Lissajous de la planche, tracée en direct (grille pointillée, cadre),
//   dont la phase glisse lentement : la figure tourne sur elle-même comme sur un oscilloscope.
// Valeurs > 1 : le caisson « brille » (bloom). Avec le son, le trait et l'écran s'intensifient.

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
uniform vec2 uAspect;
uniform float uMode;
uniform float uLevel; // volume du son en direct (0 si coupé)
uniform sampler2D uVideo;
uniform float uVideoAspect;
uniform float uZoom;
uniform float uBg; // gris du fond de la vidéo, ramené au blanc
uniform float uReady; // 1 dès que la vidéo a une image
uniform float uTintMix; // 0 = couleurs de la vidéo, 1 = poussées vers la teinte du caisson
varying vec2 vUv;

// distance d'un point au segment [a, b]
float seg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
  return length(pa - ba * h);
}

void main() {
  float aspect = uAspect.x;
  vec3 paper = vec3(1.18, 1.19, 1.22) * (1.0 + uLevel * 0.25);
  vec3 col;
  if (uMode < 0.5) {
    // vidéo recadrée pour couvrir l'écran (comme object-fit: cover), un peu zoomée sur le dessin
    vec2 uv = vUv - 0.5;
    if (uVideoAspect > aspect) uv.x *= aspect / uVideoAspect;
    else uv.y *= uVideoAspect / aspect;
    uv = uv / uZoom + 0.5;
    // les traits sont fins : on garde le plus foncé de 5 lectures voisines (ils s'épaississent un peu)
    vec2 o = vec2(1.0 / 1920.0, 1.0 / 1080.0) * 2.2 / uZoom;
    vec3 v = texture2D(uVideo, uv).rgb;
    v = min(v, texture2D(uVideo, uv + vec2(o.x, 0.0)).rgb);
    v = min(v, texture2D(uVideo, uv - vec2(o.x, 0.0)).rgb);
    v = min(v, texture2D(uVideo, uv + vec2(0.0, o.y)).rgb);
    v = min(v, texture2D(uVideo, uv - vec2(0.0, o.y)).rgb);
    // le fond gris de la vidéo devient le blanc du caisson ; les traits gardent leur couleur
    vec3 c = clamp(v / uBg, 0.0, 1.0);
    float ink = 1.0 - min(min(c.r, c.g), c.b);
    ink = clamp(ink * (1.0 + uLevel * 1.2), 0.0, 1.0);
    // teinte des traits : leur couleur, poussée vers la teinte du caisson et bien saturée
    vec3 inkCol = mix(c, uTint, 0.5) * (1.05 + uLevel * 0.6);
    inkCol = mix(c * (1.05 + uLevel * 0.6), inkCol, uTintMix);
    col = mix(paper, inkCol, smoothstep(0.02, 0.35, ink) * uReady);
  } else {
    // planche de Lissajous : x = sin(3t + φ), y = sin(2t), dans un cadre carré centré
    vec2 p = (vUv - 0.5) * vec2(aspect, 1.0) / 0.8; // le cadre fait 80 % de la hauteur
    float px = fwidth(p.x);
    float ink = 0.0;
    // cadre et grille pointillée 6 × 6
    vec2 q = abs(p);
    float frame = max(q.x, q.y);
    float inside = step(frame, 0.5);
    ink = max(ink, (1.0 - smoothstep(0.0, px * 1.5, abs(frame - 0.5))) * 0.9);
    vec2 g = abs(fract(p * 6.0 + 0.5) - 0.5) / 6.0; // distance à la ligne de grille la plus proche
    float dots = step(0.5, fract((p.x + p.y) * 70.0)); // pointillés
    float grid = (1.0 - smoothstep(0.0, px * 1.2, min(g.x, g.y))) * dots * inside;
    ink = max(ink, grid * 0.55);
    // la courbe : 160 segments
    float phi = 1.5708 + uTime * 0.35;
    float d = 1e3;
    vec2 prev = vec2(sin(phi), 0.0) * 0.44;
    for (int i = 1; i <= 160; i++) {
      float t = float(i) / 160.0 * 6.28318;
      vec2 cur = vec2(sin(3.0 * t + phi), sin(2.0 * t)) * 0.44;
      d = min(d, seg(p, prev, cur));
      prev = cur;
    }
    float stroke = 1.0 - smoothstep(px * (0.7 + uLevel * 1.2), px * (1.5 + uLevel * 1.8), d);
    ink = max(ink, stroke);
    ink = clamp(ink * (1.0 + uLevel * 0.8), 0.0, 1.0);
    col = mix(paper, uTint * (1.15 + uLevel * 0.6), ink);
  }
  float vig = smoothstep(1.1, 0.2, length(vUv - 0.5) * 1.6);
  gl_FragColor = vec4(col * mix(0.86, 1.0, vig), 1.0);
}
`

export function noiseMaterial(tint: string, aspect: number, mode: 0 | 1) {
  return new THREE.ShaderMaterial({
    vertexShader: vertex,
    fragmentShader: fragment,
    uniforms: {
      uTime: { value: 0 },
      uTint: { value: new THREE.Color(tint) },
      uAspect: { value: new THREE.Vector2(aspect, 1) },
      uMode: { value: mode },
      uLevel: { value: 0 },
      uVideo: { value: null },
      uVideoAspect: { value: 16 / 9 },
      uZoom: { value: 1 },
      uBg: { value: 0.92 },
      uTintMix: { value: 1 },
      uReady: { value: 0 },
    },
    toneMapped: false,
  })
}
