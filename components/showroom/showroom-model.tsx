"use client"

// La pièce modélisée dans Blender (blender/build_showroom.py, export « --flat ») : murs blancs unis,
// mobilier en métal éclairé par un panorama 360° de la pièce rendu dans Blender.

import { ContactShadows, MeshReflectorMaterial, useGLTF } from "@react-three/drei"
import { useEffect } from "react"
import * as THREE from "three"

const MODEL = "/v2/showroom.glb"
const DRACO = "/draco/" // décodeur servi par le site (pas de CDN)

// Les mesures du sol, identiques au script Blender
const FLOOR = { x0: -6.2, x1: 6.2, z0: -3.2, z1: 7.0 }

export function ShowroomModel() {
  const { scene } = useGLTF(MODEL, DRACO)

  // On adapte les matériaux exportés au rendu web : que du blanc et du métal
  useEffect(() => {
    scene.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh)) return
      const mat = obj.material as THREE.MeshStandardMaterial
      const name = obj.name
      // le tee et le cintre portent leur ombre sur le panneau et le mobilier
      obj.receiveShadow = true

      if (name === "bake_floor") {
        obj.visible = false // remplacé par le sol réfléchissant plus bas
        return
      }
      if (name === "bake_lightbox") {
        // Caisson rétroéclairé : blanc pur, légèrement au-dessus du blanc des murs
        obj.material = new THREE.MeshBasicMaterial({ color: "#fbfcfd", toneMapped: false })
        return
      }
      if (name.startsWith("bake_")) {
        obj.material = new THREE.MeshStandardMaterial({ color: "#f1f1f1", roughness: 0.95 })
        return
      }
      if (name.includes("wall_metal")) {
        // Tôle d'inox brossé : vrai métal, reflète la pièce (flou, dans le sens du brossage)
        obj.material = new THREE.MeshStandardMaterial({
          map: mat.map,
          color: "#c8ccd1",
          metalness: 0.92,
          roughness: 0.34,
          envMapIntensity: 1.2,
        })
        return
      }
      if (name.includes("lightpanel")) {
        // Caissons lumineux : l'image floue, rétroéclairée
        obj.material = new THREE.MeshBasicMaterial({ map: mat.map, color: new THREE.Color(1.08, 1.08, 1.1), toneMapped: false })
        return
      }
      if (name.includes("neon") || name.includes("led")) {
        mat.emissive = new THREE.Color("#f2f8ff")
        mat.emissiveIntensity = 5
        mat.toneMapped = false
        return
      }
      if (name.includes("glass")) {
        obj.material = new THREE.MeshPhysicalMaterial({
          color: "#e4f0ec",
          roughness: 0.04,
          transparent: true,
          opacity: 0.28,
          clearcoat: 1,
          depthWrite: false,
        })
        return
      }
      if (name.includes("frosted")) {
        obj.material = new THREE.MeshStandardMaterial({ color: "#f4f5f6", roughness: 0.6, transparent: true, opacity: 0.78 })
        return
      }
      if (name.includes("tape_white")) {
        obj.material = new THREE.MeshBasicMaterial({ color: "#ffffff" })
      }
    })
  }, [scene])

  return (
    <>
      <primitive object={scene} />
      {/* Sol gris très clair avec un reflet flou */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[(FLOOR.x0 + FLOOR.x1) / 2, 0, (FLOOR.z0 + FLOOR.z1) / 2]}>
        <planeGeometry args={[FLOOR.x1 - FLOOR.x0, FLOOR.z1 - FLOOR.z0]} />
        <MeshReflectorMaterial
          color="#e2e3e5"
          roughness={0.8}
          metalness={0}
          mirror={0.3}
          blur={[500, 140]}
          resolution={1024}
          mixBlur={1.2}
          mixStrength={0.8}
          depthScale={0.5}
          minDepthThreshold={0.5}
          maxDepthThreshold={1.3}
        />
      </mesh>
      {/* Ombres douces sous le mobilier */}
      <ContactShadows position={[0, 0.002, -2.2]} scale={[4, 1.6]} resolution={1024} far={2.4} blur={2.4} opacity={0.35} frames={1} />
    </>
  )
}

useGLTF.preload(MODEL, DRACO)
