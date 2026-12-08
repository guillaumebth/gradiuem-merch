"use client"

// Caméra isométrique (orthographique) : vue de trois quarts du dessus, cadrage qui s'adapte à la fenêtre,
// zoom molette / pincement, et rapprochement sur l'article choisi.

import { useFrame, useThree } from "@react-three/fiber"
import { useEffect, useRef } from "react"
import * as THREE from "three"

// Direction de la caméra : 45° de côté, ~33° au-dessus de l'horizon (proche de l'isométrie vraie)
const AZIMUTH = Math.PI / 4
const ELEVATION = THREE.MathUtils.degToRad(32)
const DISTANCE = 20
const HOME_TARGET = new THREE.Vector3(0, 0.95, 0)
// Taille de scène à faire tenir dans la fenêtre (m)
const FIT = { w: 5.6, h: 5.3 }
const ZOOM_MIN = 0.7 // vue la plus large = vue de départ
const ZOOM_MAX = 3.2

export function IsoCamera({ focus, ready }: { focus: [number, number, number] | null; ready: boolean }) {
  const gl = useThree((s) => s.gl)
  const zoom = useRef(ZOOM_MIN)
  const target = useRef(HOME_TARGET.clone())
  const goal = useRef(new THREE.Vector3())
  const intro = useRef(0)

  useEffect(() => {
    const el = gl.domElement
    const clamp = (z: number) => THREE.MathUtils.clamp(z, ZOOM_MIN, ZOOM_MAX)
    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      zoom.current = clamp(zoom.current * Math.exp(-e.deltaY * 0.0015))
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
      zoom.current = clamp(zoom.current * (d / pinch))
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
    const camera = state.camera as THREE.OrthographicCamera
    const { width, height } = state.size
    // entrée : la scène tourne d'un quart de tour en arrivant
    intro.current = ready ? THREE.MathUtils.damp(intro.current, 1, 1.6, delta) : 0
    const spin = (1 - intro.current) * 0.9

    const fit = Math.min(width / FIT.w, height / FIT.h)
    const want = fit * zoom.current * (focus ? 2.1 : 1) * (0.75 + 0.25 * intro.current)
    camera.zoom = THREE.MathUtils.damp(camera.zoom, want, focus ? 3.5 : 4, delta)
    camera.updateProjectionMatrix()

    goal.current.copy(focus ? new THREE.Vector3(...focus) : HOME_TARGET)
    target.current.lerp(goal.current, 1 - Math.exp(-3.5 * delta))

    // vue fixe : la pièce ne suit pas la souris
    const az = AZIMUTH + spin
    const el = ELEVATION
    camera.position.set(
      target.current.x + Math.sin(az) * Math.cos(el) * DISTANCE,
      target.current.y + Math.sin(el) * DISTANCE,
      target.current.z + Math.cos(az) * Math.cos(el) * DISTANCE,
    )
    camera.lookAt(target.current)
  })

  return null
}
