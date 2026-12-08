"use client"

// Un article sur le portant : cintre chromé + vêtement 3D.
// Survol = il grossit, se tourne vers nous et l'étiquette nom / prix apparaît ; clic = fiche produit.

import { Html } from "@react-three/drei"
import { useFrame } from "@react-three/fiber"
import { useRef, useState } from "react"
import * as THREE from "three"

import { GarmentModel, HangerBody, HangerHook, hookGeometry, shouldersGeometry } from "@/components/showroom/piece"
import type { IsoItem as Item } from "@/lib/iso"

import { GLASS_DARK } from "./product-sheet"

type Props = {
  item: Item
  hovered: boolean
  onHover: (id: string | null) => void
  onSelect: (id: string) => void
}

export function IsoItem({ item, hovered, onHover, onSelect }: Props) {
  const [geo] = useState(() => ({ hook: hookGeometry(), shoulders: shouldersGeometry(item.hangerHalf) }))
  const body = useRef<THREE.Group>(null)
  const root = useRef<THREE.Group>(null)

  useFrame(({ clock }, delta) => {
    const g = body.current
    const r = root.current
    if (!g || !r) return
    const t = clock.elapsedTime
    // pivote sur son crochet vers la caméra (qui est à droite, en diagonale) + léger balancement
    const turn = THREE.MathUtils.damp(g.userData.turn ?? 0, hovered ? 0.5 : 0, 5, delta)
    g.userData.turn = turn
    g.rotation.y = turn + Math.sin(t * 0.6) * 0.02
    g.rotation.z = Math.sin(t * 0.9) * 0.006
    // grossit depuis le crochet
    const s = THREE.MathUtils.damp(r.scale.x, item.scale * (hovered ? 1.14 : 1), 7, delta)
    r.scale.setScalar(s)
  })

  return (
    <group ref={root} position={item.position} scale={item.scale}>
      <HangerHook geometry={geo.hook} />
      <group ref={body}>
        <HangerBody half={item.hangerHalf} geometry={geo.shoulders} />
        <group
          onPointerOver={(e) => {
            e.stopPropagation()
            onHover(item.product.id)
            document.body.style.cursor = "pointer"
          }}
          onPointerOut={() => {
            onHover(null)
            document.body.style.cursor = ""
          }}
          onClick={(e) => {
            e.stopPropagation()
            onSelect(item.product.id)
          }}
        >
          <GarmentModel url={item.model} />
        </group>
        {hovered && (
          <Html center position={[0, -0.92, 0.1]} zIndexRange={[10, 0]} style={{ pointerEvents: "none" }}>
            <p className={`flex h-9 items-center gap-6 rounded-full px-4 font-favorit text-[12px] leading-none whitespace-nowrap text-white uppercase ${GLASS_DARK}`}>
              <span>{item.product.name}</span>
              <span>{item.product.price}</span>
            </p>
          </Html>
        )}
      </group>
    </group>
  )
}
