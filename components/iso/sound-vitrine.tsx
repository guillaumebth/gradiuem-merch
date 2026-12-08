"use client"

// La vitrine « lab » accrochée au mur : le son Gradium (le même que la home, lib/waveform.json)
// sculpté en une forme 3D organique, qui défile et réagit au son quand il joue.

import { useFrame } from "@react-three/fiber"
import { useRef, useState } from "react"
import * as THREE from "three"

import waveform from "@/lib/waveform.json"

import { soundLevel, soundTime } from "./iso-sound"

const ENERGY = waveform.energy
const RATE = waveform.rate // échantillons par seconde

const DISCS = 120 // nombre de disques = 6 s de son visibles
const LENGTH = 1.04
const R_MAX = 0.235

// L'énergie du son en texture (1 px = 1 échantillon), lue et lissée directement dans le shader
function energyTexture() {
  const data = new Uint8Array(ENERGY.length)
  ENERGY.forEach((e, i) => (data[i] = Math.round(Math.min(1, e) * 255)))
  const t = new THREE.DataTexture(data, ENERGY.length, 1, THREE.RedFormat, THREE.UnsignedByteType)
  t.wrapS = THREE.RepeatWrapping
  t.magFilter = THREE.LinearFilter
  t.minFilter = THREE.LinearFilter
  t.needsUpdate = true
  return t
}

// Une forme continue, comme une matière vivante : son rayon suit l'énergie du son, la surface
// ondule lentement (bruit), l'axe se cambre, les bouts se referment. Des fines lignes noires
// gravées défilent avec le son, souvenir des disques. Tout est calculé dans le vertex shader.
const SHAPE = /* glsl */ `
uniform sampler2D uEnergy;
uniform float uHead;
uniform float uTime;
uniform float uGain;
uniform float uLive;
varying float vSlice;

float h3(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
float n3(vec3 p) {
  vec3 i = floor(p), f = fract(p);
  vec3 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(h3(i), h3(i + vec3(1, 0, 0)), u.x), mix(h3(i + vec3(0, 1, 0)), h3(i + vec3(1, 1, 0)), u.x), u.y),
    mix(mix(h3(i + vec3(0, 0, 1)), h3(i + vec3(1, 0, 1)), u.x), mix(h3(i + vec3(0, 1, 1)), h3(i + vec3(1, 1, 1)), u.x), u.y),
    u.z);
}
// lissage gaussien large : sans lui, la forme a des petits angles à chaque échantillon, et les
// reflets grésillent quand l'onde défile
float energy(float s) {
  float e = 0.0, wsum = 0.0;
  for (int k = -6; k <= 6; k++) {
    float w = exp(-float(k * k) / 18.0);
    e += w * texture2D(uEnergy, vec2((s + float(k) * 1.1) / ${ENERGY.length}.0, 0.5)).r;
    wsum += w;
  }
  return e / wsum;
}
// t = position le long de l'onde (0 → 1), a = angle autour de l'axe
vec3 shape(float t, float a) {
  float s = uHead + t * ${DISCS}.0;
  float near = exp(-pow((t - 0.5) / 0.12, 2.0));
  float r = 0.012 + min(1.0, pow(energy(s), 0.7) * uGain * (1.0 + uLive * near * 0.4)) * ${R_MAX};
  float cap = pow(sin(3.14159 * clamp(t, 0.0, 1.0)), 0.45); // les bouts se referment en douceur
  vec3 ring = vec3(0.0, cos(a), sin(a));
  float wob = n3(vec3(t * 5.0 - uTime * 0.35, ring.y * 1.3 + uTime * 0.12, ring.z * 1.3)) - 0.5;
  float lobes = sin(a * 3.0 + t * 9.0 - uTime * 0.6) * 0.05;
  r *= cap * (1.0 + wob * 0.6 + lobes);
  vec3 axis = vec3((t - 0.5) * ${LENGTH}, sin(t * 6.283 + uTime * 0.4) * 0.018, cos(t * 4.7 - uTime * 0.3) * 0.014);
  return axis + ring * r;
}
`

function Wave() {
  const [geometry] = useState(() => {
    // grille (t, angle) : la forme est reconstruite par le shader
    const g = new THREE.PlaneGeometry(1, 1, 170, 56)
    return g
  })
  // dans une ref : les uniforms changent à chaque image, hors du rendu React
  const uniforms = useRef({
    uEnergy: { value: null as THREE.DataTexture | null },
    uHead: { value: 0 },
    uTime: { value: 0 },
    uGain: { value: 0.8 },
    uLive: { value: 0 },
  })
  const [material] = useState(() => {
    const m = new THREE.MeshPhysicalMaterial({
      // verre rouge (le rouge des illustrations) : laqué, très lisse, un peu translucide.
      // (pas de « transmission » : elle coûte une passe de rendu et délave le rouge)
      color: "#e8101a",
      roughness: 0.1,
      metalness: 0,
      clearcoat: 1,
      clearcoatRoughness: 0.03,
      transparent: true,
      opacity: 0.86,
      envMapIntensity: 0.8,
    })
    m.onBeforeCompile = (shader) => {
      uniforms.current.uEnergy.value ??= energyTexture()
      Object.assign(shader.uniforms, uniforms.current)
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", `#include <common>\n${SHAPE}`)
        .replace(
          "#include <beginnormal_vertex>",
          `float st = uv.x;
          float sa = uv.y * 6.28318;
          vec3 P = shape(st, sa);
          vec3 dT = shape(st + 0.01, sa) - P;
          vec3 dA = shape(st, sa + 0.05) - P;
          vec3 objectNormal = normalize(cross(dT, dA));
          if (length(cross(dA, dT)) < 1e-7) objectNormal = vec3(sign(st - 0.5), 0.0, 0.0);
          vSlice = uHead + st * ${DISCS}.0;`,
        )
        .replace("#include <begin_vertex>", "vec3 transformed = P;")
      shader.fragmentShader = shader.fragmentShader
        .replace("#include <common>", "#include <common>\nvarying float vSlice;")
        .replace(
          "#include <color_fragment>",
          `#include <color_fragment>
          // lignes gravées, une tous les huit « disques » : de larges bandes rouges bien lisibles
          float line = abs(fract(vSlice * 0.125) - 0.5);
          float w = fwidth(vSlice * 0.125);
          diffuseColor.rgb = mix(vec3(0.05), diffuseColor.rgb, smoothstep(0.0, w * 1.5, line - 0.05));`,
        )
    }
    return m
  })
  const wire = useRef<THREE.MeshBasicMaterial>(null)

  useFrame(({ clock }) => {
    // Son allumé : l'onde suit la vraie lecture (le milieu = l'instant entendu) et gonfle avec le
    // volume en direct. Son coupé : elle défile seule, plus calme.
    const time = soundTime()
    const live = soundLevel()
    const playing = time !== null
    const u = uniforms.current
    u.uHead.value = (playing ? time : clock.elapsedTime) * RATE - DISCS / 2
    u.uTime.value = clock.elapsedTime
    // elle respire : un lent gonflement (environ 6 s par souffle), plus discret quand le son joue
    const t = clock.elapsedTime
    const breath = Math.sin(t * 1.05) * 0.7 + Math.sin(t * 0.41 + 1.3) * 0.3
    u.uGain.value = playing ? (0.85 + live * 0.5) * (1 + breath * 0.04) : 0.8 * (1 + breath * 0.14)
    u.uLive.value = live
    const k = 0.9 + live * 3 + (playing ? 0 : breath * 0.15)
    wire.current?.color.setRGB(1.6 * k, 1.7 * k, 2 * k)
  })

  return (
    <group>
      <mesh geometry={geometry} material={material} frustumCulled={false} />
      {/* le fil lumineux qui traverse l'onde */}
      <mesh rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.0016, 0.0016, LENGTH + 0.08, 8]} />
        <meshBasicMaterial ref={wire} color={[1.6, 1.7, 2]} toneMapped={false} />
      </mesh>
    </group>
  )
}

// Vitrine murale : un caisson accroché au mur, fond blanc mat (la forme rouge s'en détache),
// dessous en alu satiné, barre LED au fond, façade, côtés et dessus en verre.
// position = centre du caisson, contre la face du mur.
const CW = 0.82 // largeur, hauteur, profondeur du caisson
const CH = 0.4
const CD = 0.3
const WAVE_SCALE = 0.76 // l'onde, à la taille du caisson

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
      {/* l'onde, au milieu du caisson */}
      <group position={[0, 0, CD / 2 + 0.006]} scale={WAVE_SCALE}>
        <Wave />
      </group>
    </group>
  )
}

