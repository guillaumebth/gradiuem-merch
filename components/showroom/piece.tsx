"use client"

// Une pièce Gradium dans la pièce : image détourée sur un plan, cintre chromé si elle est accrochée.
// Survol = étiquette nom / prix comme sur le site ; clic = la caméra vient la regarder de près.

import { Html, useGLTF, useTexture } from "@react-three/drei"
import { useFrame } from "@react-three/fiber"
import { useRef, useState } from "react"
import * as THREE from "three"

import { DISPLAY_SCALE, WALL, type ShowroomPiece } from "@/lib/showroom"


// Cintre en métal chromé, en deux parties :
// - le crochet, qui s'enroule autour de la barre et ne tourne pas (crochet pivotant) ;
// - le corps (tige, épaules courbes, barre basse), qui tourne avec le vêtement.
const HOOK_R = 0.022 // rayon du crochet autour de la barre murale (Ø 28 mm)

export function hookGeometry() {
  const pts: THREE.Vector3[] = []
  for (let i = 0; i <= 40; i++) {
    // du dessous de la barre, par l'avant, le dessus, puis redescend derrière
    const a = THREE.MathUtils.degToRad(-90 + (i / 40) * 300)
    pts.push(new THREE.Vector3(0, Math.sin(a) * HOOK_R, Math.cos(a) * HOOK_R))
  }
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 64, 0.0042, 10, false)
}

export function shouldersGeometry(half: number) {
  const curve = new THREE.CatmullRomCurve3(
    [
      [-half, -0.128],
      [-half * 0.72, -0.112],
      [-half * 0.36, -0.09],
      [0, -0.072],
      [half * 0.36, -0.09],
      [half * 0.72, -0.112],
      [half, -0.128],
    ].map(([x, y]) => new THREE.Vector3(x, y, 0)),
  )
  return new THREE.TubeGeometry(curve, 64, 0.0068, 12, false)
}

function Chrome() {
  return <meshStandardMaterial color="#eceef0" metalness={1} roughness={0.14} envMapIntensity={1.4} />
}

export function HangerHook({ geometry }: { geometry: THREE.TubeGeometry }) {
  return (
    <group>
      <mesh castShadow geometry={geometry}>
        <Chrome />
      </mesh>
      {/* petite bille au bout du crochet */}
      <mesh castShadow position={[0, Math.sin(THREE.MathUtils.degToRad(210)) * HOOK_R, Math.cos(THREE.MathUtils.degToRad(210)) * HOOK_R]}>
        <sphereGeometry args={[0.0055, 12, 8]} />
        <Chrome />
      </mesh>
    </group>
  )
}

export function HangerBody({ half, geometry }: { half: number; geometry: THREE.TubeGeometry }) {
  return (
    <group>
      {/* tige entre le crochet et les épaules, avec sa bague */}
      <mesh castShadow position={[0, -(HOOK_R + 0.072) / 2, 0]}>
        <cylinderGeometry args={[0.0042, 0.0042, 0.072 - HOOK_R, 10]} />
        <Chrome />
      </mesh>
      <mesh castShadow position={[0, -0.066, 0]}>
        <cylinderGeometry args={[0.009, 0.011, 0.014, 16]} />
        <Chrome />
      </mesh>
      <mesh castShadow geometry={geometry}>
        <Chrome />
      </mesh>
      {[-1, 1].map((side) => (
        <mesh castShadow key={side} position={[side * half, -0.128, 0]}>
          <sphereGeometry args={[0.0095, 16, 12]} />
          <Chrome />
        </mesh>
      ))}
      {/* barre basse */}
      <mesh castShadow position={[0, -0.134, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.0032, 0.0032, half * 1.86, 8]} />
        <Chrome />
      </mesh>
    </group>
  )
}

// Vêtement en vrai 3D (blender/clo_garment.py, patron CLO3D) : origine sur l'axe de la barre, il tombe sur le cintre.
// Matière coton : mate, avec le léger « velours » (sheen) du jersey sous la lumière rasante.
export function GarmentModel({ url }: { url: string }) {
  const { scene } = useGLTF(url, "/draco/")
  const [model] = useState(() => {
    const clone = scene.clone(true)
    clone.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return
      const src = o.material as THREE.MeshStandardMaterial
      if (src.map) src.map.anisotropy = 8 // prints nets même en biais
      o.material = new THREE.MeshPhysicalMaterial({
        map: src.map,
        color: src.map ? "#f2f2f2" : "#cfcfcf",
        roughness: 0.92,
        metalness: 0,
        sheen: 0.25,
        sheenRoughness: 0.8,
        sheenColor: new THREE.Color("#d8dde3"),
        envMapIntensity: 0.8,
      })
      o.castShadow = true
      o.receiveShadow = true
    })
    return clone
  })
  return <primitive object={model} />
}

type PieceProps = {
  piece: ShowroomPiece
  index: number
  hovered: boolean
  selected: boolean
  onHover: (id: string | null) => void
  onSelect: (id: string) => void
}

export function Piece({ piece, index, hovered, selected, onHover, onSelect }: PieceProps) {
  const texture = useTexture(piece.texture, (t) => {
    t.colorSpace = THREE.SRGBColorSpace
    t.anisotropy = 8
  })

  // Pièces sur cintre : tout le groupe (cintre + vêtement) est agrandi ; on travaille ici en unités « avant agrandissement »
  const scale = piece.hanger ? DISPLAY_SCALE : 1
  const width = piece.width / scale
  const hangerHalf = piece.hangerHalf ?? width * 0.44
  const [hanger] = useState(() =>
    piece.hanger ? { hook: hookGeometry(), shoulders: shouldersGeometry(hangerHalf) } : null,
  )
  const swing = useRef<THREE.Group>(null)
  const height = width / piece.aspect
  const [px, py, pz] = piece.position

  // Le cintre pivote autour de la barre murale : on place le pivot sur la barre
  const pivot: [number, number, number] = piece.hanger ? [px, WALL.barY, pz] : [px, py, pz]
  const offsetY = piece.hanger ? (py - WALL.barY) / scale : 0

  useFrame(({ clock, pointer }, delta) => {
    const group = swing.current
    if (!group) return
    const t = clock.elapsedTime
    if (piece.hanger) {
      // Au survol, la pièce pivote sur son crochet pour suivre la souris ; sinon léger balancement
      const sway = Math.sin(t * 0.6 + index * 1.7) * 0.02
      const base = group.userData.turn ?? 0
      const turn = THREE.MathUtils.damp(base, hovered ? THREE.MathUtils.clamp(pointer.x * 0.9, -0.35, 0.35) : 0, 5, delta)
      group.userData.turn = turn
      group.rotation.y = turn + sway
      group.rotation.z = Math.sin(t * 0.9 + index) * 0.006
      // et s'avance un peu sur sa barre (le crochet glisse)
      group.position.z = THREE.MathUtils.damp(group.position.z, hovered ? 0.05 : 0, 6, delta)
    } else {
      // Les pièces posées tournent doucement vers la caméra au survol
      const target = (piece.rotation?.[1] ?? 0) + (hovered ? -(piece.rotation?.[1] ?? 0) : 0)
      group.rotation.y = THREE.MathUtils.damp(group.rotation.y, target, 4, delta)
    }
    const s = THREE.MathUtils.damp(group.scale.x, hovered && !selected && !piece.hanger ? 1.03 : 1, 6, delta)
    group.scale.setScalar(s)
  })

  return (
    <group position={pivot} scale={scale}>
      {hanger && <HangerHook geometry={hanger.hook} />}
      <group
        ref={swing}
        rotation={piece.hanger ? undefined : [0, piece.rotation?.[1] ?? 0, 0]}
      >
        {hanger && <HangerBody half={hangerHalf} geometry={hanger.shoulders} />}
        <mesh
          position={[0, offsetY, piece.hanger ? 0.01 : 0]}
          rotation={piece.hanger ? undefined : [piece.rotation?.[0] ?? 0, 0, 0]}
          onPointerOver={(e) => {
            e.stopPropagation()
            onHover(piece.product.id)
            document.body.style.cursor = "pointer"
          }}
          onPointerOut={() => {
            onHover(null)
            document.body.style.cursor = ""
          }}
          onClick={(e) => {
            e.stopPropagation()
            onSelect(piece.product.id)
          }}
        >
          <planeGeometry args={[width, height]} />
          <meshBasicMaterial
            map={texture}
            transparent
            alphaTest={0.4}
            side={THREE.DoubleSide}
            toneMapped={false}
            visible={!piece.model}
          />
        </mesh>
        {piece.model && (
          <GarmentModel url={piece.model} />
        )}
        {(hovered || selected) && (
          <Html center position={[0, offsetY - height / 2 - 0.06, 0]} zIndexRange={[10, 0]} style={{ pointerEvents: "none" }}>
            <p className="flex h-[30px] w-[153px] items-center justify-between bg-store-tag-dark px-2 font-favorit text-[12px] leading-none whitespace-nowrap text-white uppercase">
              <span>{piece.product.name}</span>
              <span>{piece.product.price}</span>
            </p>
          </Html>
        )}
      </group>
    </group>
  )
}
