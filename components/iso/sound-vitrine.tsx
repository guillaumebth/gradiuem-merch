"use client"

// La vitrine « lab » accrochée au mur : le son Gradium (le même que la home, lib/waveform.json)
// en gouttes de verre rouge qui flottent, fusionnent et réagissent au son quand il joue.

import { useFrame } from "@react-three/fiber"
import { useRef, useState } from "react"
import * as THREE from "three"

import { noReflect } from "./reflective-floor"

import waveform from "@/lib/waveform.json"

import { soundLevel, soundTime } from "./iso-sound"

const ENERGY = waveform.energy
const RATE = waveform.rate // échantillons par seconde

// Des gouttes de verre rouge qui flottent dans le caisson et fusionnent entre elles (métaballes).
// La forme est tracée par lancer de rayons dans le shader (sans géométrie ni rendu en plus) :
// le rouge vient de l'épaisseur traversée (rose sur les bords fins, rouge profond au cœur),
// avec les reflets nets d'un verre. Elles respirent seules et gonflent avec le son.
const BALLS = 7
const BOX: [number, number, number] = [0.78, 0.35, 0.25] // volume où elles évoluent

const MARCH = /* glsl */ `
uniform vec4 uBalls[${BALLS}];
uniform vec3 uCamDir;
uniform float uLevel;
varying vec3 vPos;

float smin(float a, float b, float k) {
  float h = max(k - abs(a - b), 0.0) / k;
  return min(a, b) - h * h * k * 0.25;
}
float map(vec3 p) {
  float d = 1e3;
  for (int i = 0; i < ${BALLS}; i++) d = smin(d, length(p - uBalls[i].xyz) - uBalls[i].w, 0.16);
  return d;
}
vec3 nrm(vec3 p) {
  const vec2 e = vec2(0.0009, -0.0009);
  return normalize(e.xyy * map(p + e.xyy) + e.yyx * map(p + e.yyx) + e.yxy * map(p + e.yxy) + e.xxx * map(p + e.xxx));
}

void main() {
  vec3 rd = normalize(uCamDir);
  vec3 p = vPos;
  float t = 0.0, dmin = 1e3;
  bool hit = false;
  for (int i = 0; i < 64; i++) {
    float d = map(p);
    dmin = min(dmin, d);
    if (d < 0.0006) { hit = true; break; }
    t += d;
    p = vPos + rd * t;
    if (t > 0.9) break;
  }
  // bord adouci : un rayon qui frôle la forme garde un peu de son liseré (pas d'escalier)
  float alpha = hit ? 1.0 : 1.0 - smoothstep(0.0, 0.0022, dmin);
  if (alpha <= 0.0) discard;
  vec3 n = hit ? nrm(p) : -rd;
  vec3 v = -rd;
  float fres = 0.04 + 0.96 * pow(1.0 - max(dot(n, v), 0.0), 5.0);
  // épaisseur traversée par le rayon réfracté
  vec3 rr = refract(rd, n, 1.0 / 1.5);
  vec3 q = p - n * 0.002;
  float th = 0.0;
  for (int i = 0; i < 28; i++) {
    float d = map(q);
    if (d > 0.0) break;
    float st = max(-d, 0.004);
    q += rr * st;
    th += st;
  }
  // absorption du verre rouge (Beer-Lambert) devant le fond blanc du caisson
  vec3 T = exp(-vec3(5.0, 48.0, 44.0) * th);
  vec3 back = vec3(0.95, 0.955, 0.965);
  vec3 col = back * T + vec3(1.0, 0.06, 0.08) * (1.0 - T.g) * (0.16 + uLevel * 0.5);
  // reflets : la pièce claire au-dessus, le sol plus sombre, la barre LED et les spots
  vec3 rf = reflect(rd, n);
  vec3 env = mix(vec3(0.45, 0.46, 0.5), vec3(1.25, 1.27, 1.32), smoothstep(-0.3, 0.7, rf.y));
  float spec = pow(max(dot(rf, normalize(vec3(-0.25, 1.0, 0.35))), 0.0), 90.0) * 3.0
             + pow(max(dot(rf, normalize(vec3(0.6, 0.5, 1.0))), 0.0), 220.0) * 2.2;
  col = mix(col, env, fres) + spec;
  gl_FragColor = vec4(col, alpha);
}
`

function Metaballs() {
  const mesh = useRef<THREE.Mesh>(null)
  const [material] = useState(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          uBalls: { value: Array.from({ length: BALLS }, () => new THREE.Vector4()) },
          uCamDir: { value: new THREE.Vector3(0, 0, -1) },
          uLevel: { value: 0 },
        },
        vertexShader: "varying vec3 vPos; void main() { vPos = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
        fragmentShader: MARCH,
        transparent: true,
        depthWrite: false,
      }),
  )
  // horloge propre aux gouttes : le son l'accélère à peine, sans à-coup
  const phase = useRef(0)
  const pace = useRef(0.24)
  const swell = useRef(1)
  useFrame(({ clock, camera }, delta) => {
    const mat = mesh.current?.material
    if (!(mat instanceof THREE.ShaderMaterial) || !mesh.current) return
    const u = mat.uniforms
    const time = soundTime()
    const live = soundLevel()
    const t = clock.elapsedTime
    // l'énergie du son à l'instant entendu (comme la home) ; sinon, une lente respiration
    const e = time !== null ? (ENERGY[Math.floor(time * RATE) % ENERGY.length] ?? 0) : 0
    const breath = Math.sin(t * 1.05) * 0.7 + Math.sin(t * 0.41 + 1.3) * 0.3
    const goal = time !== null ? 0.95 + e * 0.18 + live * 0.12 : 1 + breath * 0.08
    swell.current += (goal - swell.current) * Math.min(1, delta * 3)
    const gain = swell.current
    pace.current += (0.24 + live * 0.08 - pace.current) * Math.min(1, delta * 1.5)
    phase.current += Math.min(delta, 0.1) * pace.current
    const ph = phase.current
    ;(u.uBalls.value as THREE.Vector4[]).forEach((b, i) => {
      const k = i * 1.7 + 0.4
      const r = (0.068 + 0.026 * Math.sin(i * 2.3 + 1)) * gain
      // chaque goutte suit sa propre courbe de Lissajous, sans sortir du caisson
      b.set(
        Math.sin(ph * (0.6 + (i % 3) * 0.17) + k) * (BOX[0] / 2 - r - 0.02) * 0.72,
        Math.sin(ph * (0.83 + (i % 2) * 0.21) + k * 1.9) * (BOX[1] / 2 - r - 0.02) * 0.8,
        Math.cos(ph * (0.71 + (i % 4) * 0.09) + k * 0.7) * (BOX[2] / 2 - r - 0.02) * 0.8,
        r,
      )
    })
    u.uLevel.value = live
    const inv = new THREE.Matrix4().copy(mesh.current.matrixWorld).invert()
    camera.getWorldDirection(u.uCamDir.value as THREE.Vector3).transformDirection(inv)
  })
  return (
    <mesh ref={mesh} material={material} onUpdate={noReflect}>
      <boxGeometry args={BOX} />
    </mesh>
  )
}

// Vitrine murale : un caisson accroché au mur, fond blanc mat (la forme rouge s'en détache),
// dessous en alu satiné, barre LED au fond, façade, côtés et dessus en verre.
// position = centre du caisson, contre la face du mur.
const CW = 0.82 // largeur, hauteur, profondeur du caisson
const CH = 0.4
const CD = 0.3

export function SoundVitrine({ position }: { position: [number, number, number] }) {
  const [glass] = useState(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: "#ffffff",
        transparent: true,
        opacity: 0.12,
        roughness: 0.05,
        metalness: 0,
        envMapIntensity: 1.6,
        depthWrite: false,
      }),
  )
  const [alu] = useState(() => new THREE.MeshStandardMaterial({ color: "#e4e7eb", metalness: 0.9, roughness: 0.27, envMapIntensity: 1.6 }))
  const slab = 0.035 // épaisseur du dessous
  return (
    <group position={position}>
      {/* fond : panneau blanc mat sur toute la hauteur du caisson (le rouge s'en détache) */}
      <mesh receiveShadow position={[0, -0.0175, 0.006]}>
        <boxGeometry args={[CW, CH + 0.035, 0.012]} />
        <meshStandardMaterial color="#f1f2f4" metalness={0} roughness={0.7} />
      </mesh>
      {/* dessous en alu satiné ; dessus en verre (la caméra regarde d'en haut : on voit la forme
          à travers), cerclé d'un fin profilé alu */}
      <mesh castShadow receiveShadow position={[0, -(CH / 2 + slab / 2), CD / 2]} material={alu}>
        <boxGeometry args={[CW + 0.02, slab, CD]} />
      </mesh>
      <mesh position={[0, CH / 2 + 0.003, CD / 2]} material={glass}>
        <boxGeometry args={[CW, 0.006, CD]} />
      </mesh>
      <mesh position={[0, CH / 2 + 0.004, CD - 0.005]} material={alu}>
        <boxGeometry args={[CW + 0.002, 0.01, 0.01]} />
      </mesh>
      {[-1, 1].map((sx) => (
        <mesh key={sx} position={[sx * (CW / 2 - 0.004), CH / 2 + 0.004, CD / 2]} material={alu}>
          <boxGeometry args={[0.01, 0.01, CD]} />
        </mesh>
      ))}
      {/* barre LED au fond, en haut, qui éclaire la forme */}
      <mesh position={[0, CH / 2 - 0.012, 0.022]} material={alu}>
        <boxGeometry args={[CW - 0.04, 0.02, 0.02]} />
      </mesh>
      <mesh position={[0, CH / 2 - 0.023, 0.026]}>
        <boxGeometry args={[CW - 0.06, 0.003, 0.01]} />
        <meshBasicMaterial color={[2, 2.05, 2.2]} toneMapped={false} />
      </mesh>
      {/* façade et côtés en verre, profilés alu aux arêtes avant */}
      <mesh position={[0, 0, CD - 0.003]} material={glass}>
        <boxGeometry args={[CW, CH, 0.006]} />
      </mesh>
      {[-1, 1].map((sx) => (
        <group key={sx}>
          <mesh position={[sx * (CW / 2 - 0.003), 0, CD / 2]} material={glass}>
            <boxGeometry args={[0.006, CH, CD]} />
          </mesh>
          <mesh position={[sx * (CW / 2 - 0.004), 0, CD - 0.004]} material={alu}>
            <boxGeometry args={[0.01, CH, 0.01]} />
          </mesh>
        </group>
      ))}
      {/* les gouttes de verre, au milieu du caisson */}
      <group position={[0, -0.005, CD / 2 + 0.006]}>
        <Metaballs />
      </group>
    </group>
  )
}

