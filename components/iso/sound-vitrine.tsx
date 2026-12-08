"use client"

// La vitrine « lab » : sous une cloche de verre, le son Gradium (le même que la home, lib/waveform.json)
// sculpté en une onde 3D de disques noirs et blancs. L'onde défile au rythme réel du son, comme s'il jouait.

import { useFrame } from "@react-three/fiber"
import { useRef, useState } from "react"
import * as THREE from "three"

import waveform from "@/lib/waveform.json"

import { soundLevel, soundTime } from "./iso-sound"

const ENERGY = waveform.energy
const RATE = waveform.rate // échantillons par seconde

const W = 1.3 // vitrine : largeur, profondeur, hauteur du socle, hauteur de la cloche
const D = 0.64
const BASE = 0.78
const KICK = 0.05 // retrait sombre sous le socle
const GLASS = 0.56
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
float energy(float s) {
  float e = 0.0;
  for (int k = -3; k <= 3; k++) e += texture2D(uEnergy, vec2((s + float(k) * 1.4) / ${ENERGY.length}.0, 0.5)).r;
  return e / 7.0;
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
      color: "#ffffff",
      roughness: 0.3,
      metalness: 0,
      clearcoat: 1,
      clearcoatRoughness: 0.08,
      envMapIntensity: 1.3,
      side: THREE.DoubleSide,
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
          vec3 dT = shape(st + 0.004, sa) - P;
          vec3 dA = shape(st, sa + 0.03) - P;
          vec3 objectNormal = normalize(cross(dA, dT));
          if (length(cross(dA, dT)) < 1e-7) objectNormal = vec3(sign(st - 0.5), 0.0, 0.0);
          vSlice = uHead + st * ${DISCS}.0;`,
        )
        .replace("#include <begin_vertex>", "vec3 transformed = P;")
      shader.fragmentShader = shader.fragmentShader
        .replace("#include <common>", "#include <common>\nvarying float vSlice;")
        .replace(
          "#include <color_fragment>",
          `#include <color_fragment>
          // fines lignes gravées, une tous les quatre « disques »
          float line = abs(fract(vSlice * 0.25) - 0.5);
          float w = fwidth(vSlice * 0.25);
          diffuseColor.rgb = mix(vec3(0.05), diffuseColor.rgb, smoothstep(0.0, w * 1.5, line - 0.035));`,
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
    u.uGain.value = playing ? 0.85 + live * 0.5 : 0.8
    u.uLive.value = live
    const k = 0.9 + live * 3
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

export function SoundVitrine({ position, rotation = 0 }: { position: [number, number, number]; rotation?: number }) {
  const [glass] = useState(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: "#ffffff",
        transparent: true,
        opacity: 0.14,
        roughness: 0.05,
        metalness: 0,
        envMapIntensity: 1.6,
        depthWrite: false,
      }),
  )
  const t = 0.006
  const p = 0.012 // profilés alu des arêtes
  const edges: [number, number, number, number, number, number][] = [
    // x, y, z, sx, sy, sz (arêtes verticales puis horizontales hautes)
    ...[-1, 1].flatMap((sx) => [-1, 1].map((sz) => [sx * (W / 2), GLASS / 2, sz * (D / 2), p, GLASS, p] as [number, number, number, number, number, number])),
    ...[-1, 1].map((sz) => [0, GLASS, sz * (D / 2), W, p, p] as [number, number, number, number, number, number]),
    ...[-1, 1].map((sx) => [sx * (W / 2), GLASS, 0, p, p, D] as [number, number, number, number, number, number]),
  ]
  return (
    <group position={position} rotation={[0, rotation, 0]}>
      {/* socle en alu satiné, filet LED en haut */}
      {/* socle : caisson satiné posé sur un retrait sombre (joint d'ombre), arêtes en alu */}
      <mesh castShadow receiveShadow position={[0, KICK + (BASE - KICK) / 2, 0]}>
        <boxGeometry args={[W + 0.02, BASE - KICK, D + 0.02]} />
        <meshStandardMaterial color="#eceef1" metalness={0.75} roughness={0.28} envMapIntensity={1.25} />
      </mesh>
      <mesh position={[0, KICK / 2, 0]}>
        <boxGeometry args={[W - 0.04, KICK, D - 0.04]} />
        <meshStandardMaterial color="#2c2f33" metalness={0.5} roughness={0.5} />
      </mesh>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[0, s > 0 ? BASE - 0.002 : KICK + 0.002, 0]}>
          <boxGeometry args={[W + 0.026, 0.004, D + 0.026]} />
          <meshStandardMaterial color="#e2e6eb" metalness={0.9} roughness={0.27} envMapIntensity={1.6} />
        </mesh>
      ))}
      <mesh position={[0, BASE - 0.03, D / 2 + 0.0115]}>
        <boxGeometry args={[W - 0.1, 0.004, 0.002]} />
        <meshBasicMaterial color={[1.8, 1.85, 2]} toneMapped={false} />
      </mesh>
      <group position={[0, BASE, 0]}>
        {/* cloche de verre */}
        {[-1, 1].map((s) => (
          <mesh key={`z${s}`} position={[0, GLASS / 2, s * (D / 2)]} material={glass}>
            <boxGeometry args={[W, GLASS, t]} />
          </mesh>
        ))}
        {[-1, 1].map((s) => (
          <mesh key={`x${s}`} position={[s * (W / 2), GLASS / 2, 0]} material={glass}>
            <boxGeometry args={[t, GLASS, D]} />
          </mesh>
        ))}
        <mesh position={[0, GLASS, 0]} material={glass}>
          <boxGeometry args={[W, t, D]} />
        </mesh>
        {edges.map(([x, y, z, sx, sy, sz], i) => (
          <mesh key={i} position={[x, y, z]}>
            <boxGeometry args={[sx, sy, sz]} />
            <meshStandardMaterial color="#e4e7eb" metalness={1} roughness={0.25} />
          </mesh>
        ))}
        {/* l'onde, au centre de la cloche */}
        {/* tournée de biais dans la cloche : on voit les disques de trois quarts, comme dans la ref */}
        <group position={[0, GLASS / 2, 0]} rotation={[0, -0.42, 0]}>
          <Wave />
        </group>
      </group>
    </group>
  )
}
