"use client"

// Les planches Gradium épinglées sur la cloison de gauche, comme des notes de labo :
// éparpillées, un peu de travers, tenues par des pinces en alu. Le verre rétroéclairé les détache du mur.
//
// Clic sur une planche : la pince de gauche lâche, la feuille pivote autour de celle de droite
// (un vrai pendule amorti), puis se décroche et tombe en planant vers la gauche, en ondulant comme
// du papier freiné par l'air, et finit à plat sur le sol.

import { useTexture } from "@react-three/drei"
import { useFrame, type ThreeEvent } from "@react-three/fiber"
import { useRef, useState } from "react"
import * as THREE from "three"

import { PLINTHS, STAGE } from "@/lib/iso"

// z / y = centre de la planche sur la cloison, w = largeur (m), tilt = inclinaison (degrés)
const POSTERS = [
  { src: "/v3/posters/radial.webp", ratio: 870 / 900, z: -1.28, y: 2.02, w: 0.42, tilt: 2 },
  { src: "/v3/posters/gabor.webp", ratio: 722 / 900, z: -0.6, y: 2.28, w: 0.5, tilt: -1 },
  { src: "/v3/posters/lissajous.webp", ratio: 900 / 857, z: -0.78, y: 1.48, w: 0.34, tilt: -2.5 },
  { src: "/v3/posters/cochlea.webp", ratio: 900 / 587, z: 0.22, y: 1.42, w: 0.3, tilt: 1.5 },
  { src: "/v3/posters/harmonics.webp", ratio: 899 / 900, z: 0.92, y: 1.5, w: 0.44, tilt: -1.5 },
  { src: "/v3/posters/golden-g.webp", ratio: 870 / 900, z: 1.32, y: 2.12, w: 0.34, tilt: 3 },
]

type PosterDef = (typeof POSTERS)[number]

const G = 9.81
const CLIP_X = 0.34 // position des pinces, en fraction de la largeur
const ORIGIN = new THREE.Vector2()
// néons verticaux au pied de la cloison (z de la scène), voir iso-room
const NEON_BACK = -STAGE.z + STAGE.thick + 0.13
const NEON_FRONT = STAGE.z - 0.13

function Clip({ position }: { position: [number, number, number] }) {
  return (
    <mesh position={position}>
      <boxGeometry args={[0.022, 0.03, 0.012]} />
      <meshStandardMaterial color="#dfe2e6" metalness={1} roughness={0.22} />
    </mesh>
  )
}

type Phase = "pinned" | "swing" | "fall" | "slide" | "down"

// Repère local de la cloison : x le long du mur (−x = vers la gauche de l'écran), y vers le haut,
// z vers la pièce. Origine au centre de la planche ; le sol (y = 0 dans la scène) est à −p.y.
// le curseur de la page (hors du rendu React)
function setCursor(c: string) {
  document.body.style.cursor = c
}

function Poster({ p, map, index, wallX }: { p: PosterDef; map: THREE.Texture; index: number; wallX: number }) {
  const w = p.w * 1.15
  const h = w * p.ratio
  const tilt = THREE.MathUtils.degToRad(p.tilt)
  const [materials] = useState(() => {
    const paper = new THREE.MeshBasicMaterial({ color: "#e9e9e9" })
    // papier mat éclairé uniformément par la pièce : pas d'ombres ni de dégradés parasites
    const art = new THREE.MeshBasicMaterial({ map, color: new THREE.Color(0.97, 0.97, 0.97) })
    return [paper, paper, paper, paper, art, paper]
  })
  // survol : la feuille se décolle un peu du mur, le bas d'abord (on va la saisir)
  const hover = useRef(false)
  const lift = useRef(0)

  const move = useRef<THREE.Group>(null)
  const flip = useRef<THREE.Group>(null)
  const roll = useRef<THREE.Group>(null)

  const s = useRef({
    phase: "pinned" as Phase,
    t: 0,
    theta: tilt, // rotation dans le plan du mur
    omega: 0,
    pos: new THREE.Vector3(),
    vel: new THREE.Vector3(),
    phi: 0, // bascule vers l'horizontale
    y0: 0, // hauteur au décrochage, pour doser la bascule
    seed: index * 1.7 + 0.4,
  })

  // la pince de droite, dans le repère de la planche posée de travers
  const pivot = new THREE.Vector2(w * CLIP_X, h / 2 - 0.006).rotateAround(ORIGIN, tilt)
  const floor = -p.y + 0.0015 + index * 0.0007 // décalées pour ne pas scintiller si elles se chevauchent
  const out = h / 2 + 0.03 // à plat, la feuille ne doit pas rentrer dans la cloison

  // Où la feuille peut-elle se poser ? Repère : x local = −z de la scène, z local = distance à la vitre.
  // Si un socle est devant elle, la place manque pour tomber à plat : elle glisse et reste adossée
  // à la vitre, le bas posé au sol contre le socle.
  const landing = (x: number, theta: number) => {
    const half = (Math.abs(w * Math.cos(theta)) + Math.abs(h * Math.sin(theta))) / 2
    const zc = p.z - x // position de la feuille le long du mur (z de la scène)
    let gap = Infinity
    for (const pl of PLINTHS) {
      if (Math.abs(zc - pl.z) < pl.size / 2 + half + 0.01) gap = Math.min(gap, pl.x - pl.size / 2 - wallX - 0.015)
    }
    if (h + 0.03 <= gap) return { phi: -Math.PI / 2, z: out, y: floor, lean: false }
    const sin = THREE.MathUtils.clamp((gap - 0.012) / h, 0.04, 1)
    const a = Math.asin(sin)
    return { phi: -a, z: 0.006 + (h / 2) * sin, y: floor + (h / 2) * Math.cos(a), lean: true }
  }
  // la glissade s'arrête avant les néons des coins (au pied de la cloison, aux deux bouts)
  const clampX = (x: number, theta: number) => {
    const half = (Math.abs(w * Math.cos(theta)) + Math.abs(h * Math.sin(theta))) / 2
    const zMin = NEON_BACK + 0.07 + half
    const zMax = NEON_FRONT - 0.07 - half
    const zc = THREE.MathUtils.clamp(p.z - x, zMin, zMax)
    return p.z - zc
  }

  const fall = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation()
    if (s.current.phase !== "pinned") return
    s.current.phase = "swing"
    s.current.t = 0
    s.current.omega = 0.6 // la pince qui saute donne une petite impulsion
    s.current.phi = -lift.current * 0.09 // repart de la feuille soulevée, sans à-coup
    s.current.pos.z = lift.current * 0.012
    hover.current = false
    setCursor("")
  }

  useFrame((_, delta) => {
    const st = s.current
    if (st.phase === "pinned") {
      const goal = hover.current ? 1 : 0
      if (Math.abs(lift.current - goal) < 0.001) return
      lift.current = THREE.MathUtils.damp(lift.current, goal, 12, delta)
      if (move.current) move.current.position.z = lift.current * 0.012
      if (flip.current) flip.current.rotation.x = -lift.current * 0.09
      return
    }
    if (st.phase === "down") return
    const dt = Math.min(delta, 1 / 30)
    st.t += dt

    if (st.phase === "swing") {
      // pendule pesant autour de la pince de droite
      const c = new THREE.Vector2(-pivot.x, -pivot.y).rotateAround(ORIGIN, st.theta - tilt)
      const k2 = c.lengthSq() + (w * w + h * h) / 12
      st.omega += ((-G * c.x) / k2 - 1.4 * st.omega) * dt
      st.theta += st.omega * dt
      const r = new THREE.Vector2(-pivot.x, -pivot.y).rotateAround(ORIGIN, st.theta - tilt)
      st.pos.set(pivot.x + r.x, pivot.y + r.y, st.pos.z * Math.exp(-6 * dt))
      // la pince de droite lâche à son tour au bout d'un moment
      if (st.t > 0.75 + (index % 3) * 0.18) {
        st.vel.set(-st.omega * r.y, st.omega * r.x, 0)
        st.phase = "fall"
        st.t = 0
        st.y0 = st.pos.y
      }
    } else if (st.phase === "fall") {
      // chute freinée par l'air, dérive vers la gauche, ondulations de papier
      const flutter = Math.sin(st.t * 8 + st.seed)
      st.vel.y += (-G - 3.6 * st.vel.y) * dt
      st.vel.x += (-0.35 - 2 * st.vel.x + flutter * 1.4) * dt
      st.pos.x += st.vel.x * dt
      st.pos.y += st.vel.y * dt
      st.pos.x = clampX(st.pos.x, st.theta)
      const end = landing(st.pos.x, st.theta)
      const progress = THREE.MathUtils.clamp((st.y0 - st.pos.y) / (st.y0 - end.y), 0, 1)
      const ease = THREE.MathUtils.smoothstep(progress, 0, 1)
      st.pos.z = end.z * ease
      // ondulations du papier, plus discrètes quand la place est comptée
      const wobble = end.lean ? 0.12 : 0.35
      st.phi = end.phi * ease + Math.sin(st.t * 6.5 + st.seed) * wobble * (1 - ease)
      if (end.lean) st.phi = Math.max(st.phi, end.phi) // adossée : pas plus penchée que la place ne le permet
      st.omega *= Math.exp(-1.5 * dt)
      st.theta += (st.omega + Math.cos(st.t * 5 + st.seed) * 0.6 * (1 - ease)) * dt
      if (st.pos.y <= end.y) {
        st.pos.y = end.y
        st.pos.z = end.z
        st.phi = end.phi
        if (end.lean) st.vel.x = 0 // adossée : elle ne glisse plus
        st.phase = "slide"
        st.t = 0
      }
    } else if (st.phase === "slide") {
      // posée : un petit glissé sur le sol, puis plus rien
      st.vel.x *= Math.exp(-9 * dt)
      st.omega *= Math.exp(-9 * dt)
      st.pos.x = clampX(st.pos.x + st.vel.x * dt, st.theta)
      st.theta += st.omega * dt
      if (st.t > 0.4) st.phase = "down"
    }

    // la feuille ne traverse jamais la vitre : quand elle bascule, le bord qui part vers le mur
    // recule de (h/2)·sin φ ; on l'écarte d'au moins autant (+ 4 mm)
    st.pos.z = Math.max(st.pos.z, 0.004 + (h / 2) * Math.abs(Math.sin(st.phi)))
    move.current?.position.copy(st.pos)
    if (flip.current) flip.current.rotation.x = st.phi
    if (roll.current) roll.current.rotation.z = st.theta
  })

  return (
    // x local = −z de la scène : la planche se place le long du mur
    <group position={[-p.z, p.y, 0]}>
      {/* les pinces restent sur le mur */}
      <group rotation={[0, 0, tilt]}>
        <Clip position={[-w * CLIP_X, h / 2 - 0.006, 0.006]} />
        <Clip position={[w * CLIP_X, h / 2 - 0.006, 0.006]} />
      </group>
      <group ref={move}>
        <group ref={flip}>
          <group
            ref={roll}
            rotation={[0, 0, tilt]}
            onClick={fall}
            onPointerOver={(e) => {
              e.stopPropagation()
              if (s.current.phase !== "pinned") return
              hover.current = true
              setCursor("pointer")
            }}
            onPointerOut={() => {
              hover.current = false
              setCursor("")
            }}
          >
            {/* une seule feuille un peu épaisse, l'illustration sur sa face avant (matériau n° 4 = +z) :
                pas de deuxième plan collé dessus, donc plus de scintillement quand elle tourne */}
            <mesh material={materials}>
              <boxGeometry args={[w, h, 0.002]} />
            </mesh>
          </group>
        </group>
      </group>
    </group>
  )
}

export function LabPosters({ x }: { x: number }) {
  const maps = useTexture(
    POSTERS.map((p) => p.src),
    (ts) => {
      for (const t of Array.isArray(ts) ? ts : [ts]) {
        t.colorSpace = THREE.SRGBColorSpace
        t.anisotropy = 8
      }
    },
  )
  return (
    // la cloison regarde vers +x : on tourne les planches face à la pièce
    <group position={[x, 0, 0]} rotation={[0, Math.PI / 2, 0]}>
      {POSTERS.map((p, i) => (
        <Poster key={p.src} p={p} map={maps[i]} index={i} wallX={x} />
      ))}
    </group>
  )
}
