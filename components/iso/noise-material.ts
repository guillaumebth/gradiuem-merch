// Écrans des caissons lumineux : ils jouent les planches de la collection, sur fond blanc rétroéclairé.
// - mode 0 : une boucle vidéo d'une planche animée (grain de Gabor, spirale de la cochlée) ;
// - mode 1 : la courbe de Lissajous de la planche, tracée en direct (grille pointillée, cadre),
//   dont la phase glisse lentement : la figure tourne sur elle-même comme sur un oscilloscope.
// - mode 2 : un bruit qui coule lentement (volutes fluides de fbm déformé) ;
// - mode 3 : la spirale d'or de la planche (carrés de Fibonacci), qui se trace en boucle avec une
//   tête lumineuse qui s'enroule vers l'œil de la spirale.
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
uniform float uSeed;
uniform float uPower; // 1 = allumé, 0 = éteint (interrupteur du câble)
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
  } else if (uMode > 2.5) {
    // spirale d'or : rectangle d'or (largeur 1/φ, hauteur 1) découpé en carrés de Fibonacci ;
    // dans chaque carré, un quart de cercle. Les quarts s'enchaînent (haut, gauche, bas, droite…).
    vec2 p = (vUv - 0.5) * vec2(aspect, 1.0) / 0.86;
    float px = fwidth(p.x);
    float lw = px * (0.8 + uLevel * 1.2);
    vec4 r = vec4(-0.309, -0.5, 0.618, 1.0); // x0, y0, largeur, hauteur
    float head = fract(uTime * 0.06) * 10.0; // progression du tracé, en quarts de cercle
    float lines = 0.0, curve = 0.0, glow = 0.0;
    lines = max(lines, 1.0 - smoothstep(lw * 0.6, lw * 1.6, abs(max(abs(p.x) - 0.309, abs(p.y) - 0.5))));
    vec2 hp = vec2(0.0);
    for (int k = 0; k < 10; k++) {
      int dir = k - (k / 4) * 4;
      vec4 r0 = r; // le rectangle avant la découpe : la séparation ne le dépasse pas
      float s; vec2 c; vec2 a; // côté, centre de l'arc, bord du carré à tracer
      if (dir == 0) { s = r.z; c = vec2(r.x + r.z, r.y + r.w - s); a = vec2(0.0, c.y); r.w -= s; }
      else if (dir == 1) { s = r.w; c = vec2(r.x + s, r.y + r.w); a = vec2(c.x, 0.0); r.x += s; r.z -= s; }
      else if (dir == 2) { s = r.z; c = vec2(r.x, r.y + s); a = vec2(0.0, c.y); r.y += s; r.w -= s; }
      else { s = r.w; c = vec2(r.x + r.z - s, r.y); a = vec2(c.x, 0.0); r.z -= s; }
      // la séparation entre ce carré et le reste
      float edge = (dir == 1 || dir == 3) ? abs(p.x - a.x) : abs(p.y - a.y);
      float inRect = step(r0.x - px, p.x) * step(p.x, r0.x + r0.z + px) * step(r0.y - px, p.y) * step(p.y, r0.y + r0.w + px);
      lines = max(lines, (1.0 - smoothstep(lw * 0.4, lw * 1.2, edge)) * inRect * 0.6);
      // l'arc : angles de 90° + k·90° à 180° + k·90°
      float a0 = 1.5708 * float(k + 1);
      vec2 q = p - c;
      float ang = atan(q.y, q.x);
      float rel = mod(ang - a0, 6.28318); // 0 → 1,5708 sur l'arc
      float on = step(rel, 1.5708);
      float d = on > 0.5 ? abs(length(q) - s) : 1e3;
      float g = float(k) + rel / 1.5708; // position le long de la spirale
      float drawn = step(g, head);
      float stroke = 1.0 - smoothstep(lw * 0.8, lw * 2.0, d);
      curve = max(curve, stroke * mix(0.18, 1.0, drawn));
      if (float(k) <= head && head < float(k + 1)) {
        float aa = a0 + (head - float(k)) * 1.5708;
        hp = c + s * vec2(cos(aa), sin(aa));
      }
    }
    // la tête du tracé : un point plein et un halo, plus le rayon qui la relie au centre du carré
    float dh = length(p - hp);
    glow = (1.0 - smoothstep(0.008, 0.012, dh)) + exp(-dh * dh / 0.0012) * 0.35;
    // fine grille pointillée de fond
    vec2 gq = abs(fract(p * 10.0 + 0.5) - 0.5) / 10.0;
    float dots = step(0.5, fract((p.x - p.y) * 80.0));
    float grid = (1.0 - smoothstep(0.0, px, min(gq.x, gq.y))) * dots * 0.22;
    float ink = max(max(lines * 0.55, curve), max(grid, glow));
    ink = clamp(ink * (1.0 + uLevel * 0.8), 0.0, 1.0);
    col = mix(paper, uTint * (1.15 + uLevel * 0.6), ink);
  } else if (uMode > 1.5) {
    // volutes fluides : bruit déformé deux fois, qui coule lentement
    vec2 p = (vUv - 0.5) * uAspect * 1.5 + uSeed;
    float t = uTime * 0.08;
    vec2 q = vec2(fbm(p + vec2(0.0, t)), fbm(p + vec2(5.2, -t * 0.7)));
    vec2 rr = vec2(fbm(p + 3.0 * q + vec2(1.7, 9.2) + t * 0.6), fbm(p + 3.0 * q + vec2(8.3, 2.8) - t * 0.4));
    float n = fbm(p + 3.5 * rr);
    float lines = smoothstep(0.06, 0.0, abs(fract(n * 9.0) - 0.5) - 0.38);
    float ink = smoothstep(0.42, 0.78, n) * 0.85 + lines * 0.35 * smoothstep(0.3, 0.6, n);
    ink = clamp(ink * (1.0 + uLevel * 1.2), 0.0, 1.0);
    col = mix(paper, uTint * (1.15 + uLevel * 0.6), ink);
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
  col *= mix(0.86, 1.0, vig);
  // éteint : écran noir, avec juste un léger reflet en biais sur la dalle
  float sheen = smoothstep(0.0, 1.0, vUv.y) * 0.03 + smoothstep(0.35, 0.0, abs(vUv.x - vUv.y * 0.6 - 0.15)) * 0.025;
  vec3 dead = vec3(0.018, 0.019, 0.022) + sheen;
  gl_FragColor = vec4(mix(dead, col, uPower), 1.0);
}
`

export function noiseMaterial(tint: string, aspect: number, mode: 0 | 1 | 2 | 3, seed = 0) {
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
      uSeed: { value: seed },
      uPower: { value: 1 },
    },
    toneMapped: false,
  })
}
