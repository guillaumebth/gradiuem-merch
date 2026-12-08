"use client"

// La caméra : entrée en scène depuis le fond, léger suivi de la souris, zoom (molette / pincement)
// et gros plan sur une pièce choisie.

import { useFrame, useThree } from "@react-three/fiber"
import { useEffect, useRef } from "react"
import * as THREE from "three"

import { CAMERA_HOME, CAMERA_START } from "@/lib/showroom"

// Zoom : 1 = cadrage d'origine ; plus petit = plus près, plus grand = recul dans la pièce
const ZOOM_MIN = 0.55
const ZOOM_MAX = 2.6

export function CameraRig({ focus, ready }: { focus: [number, number, number] | null; ready: boolean }) {
  const lookAt = useRef(new THREE.Vector3(...CAMERA_HOME.target))
  const goal = useRef(new THREE.Vector3())
  const goalLook = useRef(new THREE.Vector3())
  const zoom = useRef(1)
  const gl = useThree((s) => s.gl)

  // Molette (trackpad compris) et pincement à deux doigts
  useEffect(() => {
    const el = gl.domElement
    const clamp = (z: number) => THREE.MathUtils.clamp(z, ZOOM_MIN, ZOOM_MAX)
    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      zoom.current = clamp(zoom.current * Math.exp(e.deltaY * 0.0012))
    }
    let pinch = 0
    const spread = (t: TouchList) => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY)
    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length === 2) pinch = spread(e.touches)
    }
    const onTouchMove = (e: TouchEvent) => {
      if (e.touches.length !== 2 || !pinch) return
      e.preventDefault()
      const d = spread(e.touches)
      zoom.current = clamp(zoom.current * (pinch / d))
      pinch = d
    }
    const onTouchEnd = () => {
      pinch = 0
    }
    el.addEventListener("wheel", onWheel, { passive: false })
    el.addEventListener("touchstart", onTouchStart, { passive: true })
    el.addEventListener("touchmove", onTouchMove, { passive: false })
    el.addEventListener("touchend", onTouchEnd)
    return () => {
      el.removeEventListener("wheel", onWheel)
      el.removeEventListener("touchstart", onTouchStart)
      el.removeEventListener("touchmove", onTouchMove)
      el.removeEventListener("touchend", onTouchEnd)
    }
  }, [gl])

  useFrame((state, delta) => {
    const camera = state.camera as THREE.PerspectiveCamera
    const pointer = state.pointer
    const aspect = state.size.width / state.size.height
    // En portrait (mobile), on élargit le champ pour garder toute la scène
    const fov = aspect < 1 ? 64 : 40
    if (camera.fov !== fov) {
      camera.fov = fov
      camera.updateProjectionMatrix()
    }
    if (!ready) {
      camera.position.set(...CAMERA_START)
      camera.lookAt(lookAt.current)
      return
    }
    const z = zoom.current
    if (focus) {
      const [x, y, fz] = focus
      // en gros plan, le zoom joue aussi (mais on ne recule pas au-delà du cadrage d'origine)
      const dist = (aspect < 1 ? 2.2 : 1.45) * Math.min(z, 1.6)
      goal.current.set(x + pointer.x * 0.08, y + 0.05 + pointer.y * 0.05, fz + dist)
      goalLook.current.set(x, y, fz)
    } else {
      // on recule le long de l'axe caméra → mur ; en reculant, on regarde un peu plus bas (le sol entre dans le cadre)
      const [hx, hy, hz] = CAMERA_HOME.position
      const [tx, ty, tz] = CAMERA_HOME.target
      const k = Math.min(z, 1)
      goal.current.set(
        tx + (hx - tx) * z + pointer.x * 0.3 * k,
        ty + (hy - ty) * z + pointer.y * 0.12 * k + (z - 1) * 0.08,
        tz + (hz - tz) * z,
      )
      goalLook.current.set(tx, ty - Math.max(0, z - 1) * 0.12, tz)
    }
    // Amorti exponentiel : rapide au début, très doux à l'arrivée
    const speed = focus ? 3 : 2.2
    camera.position.x = THREE.MathUtils.damp(camera.position.x, goal.current.x, speed, delta)
    camera.position.y = THREE.MathUtils.damp(camera.position.y, goal.current.y, speed, delta)
    camera.position.z = THREE.MathUtils.damp(camera.position.z, goal.current.z, speed, delta)
    lookAt.current.lerp(goalLook.current, 1 - Math.exp(-speed * delta))
    camera.lookAt(lookAt.current)
  })

  return null
}
