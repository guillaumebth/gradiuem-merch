"use client"

// Sol en résine satinée qui reflète vraiment la pièce (néons, écrans, socles).
//
// La caméra est orthographique et le sol horizontal : le reflet est simplement la pièce retournée
// sous le sol. À chaque image, on rend la scène miroir (échelle y = −1) dans une petite texture,
// à basse résolution, puis le sol la lit à l'endroit exact du pixel, floutée et atténuée :
// le reflet reste doux et diffus, comme sur une résine, et ne coûte qu'un petit rendu de plus.

import { useFrame, useThree } from "@react-three/fiber"
import { useEffect, useRef, useState } from "react"
import * as THREE from "three"

const SCALE = 0.35 // résolution du reflet, en fraction de l'écran
const SIZE = new THREE.Vector2()
// Calque des objets absents du reflet : le plateau sous le sol (retourné, il boucherait tout),
// la signalétique, et la wave en verre (son verre demande un rendu de plus, invisible dans le reflet).
// Plus rapide qu'un plan de coupe, qui obligeait chaque matériau à changer de version à chaque image.
export const NO_REFLECT = 3
export const noReflect = (o: THREE.Object3D) => o.layers.set(NO_REFLECT)

export function ReflectiveFloor({ width, depth, strength = 0.16 }: { width: number; depth: number; strength?: number }) {
  const floor = useRef<THREE.Mesh>(null)
  const [target] = useState(
    () => new THREE.WebGLRenderTarget(16, 16, { type: THREE.HalfFloatType, depthBuffer: true, generateMipmaps: false }),
  )
  const uniforms = useRef({
    uRefl: { value: target.texture },
    uRes: { value: new THREE.Vector2(1, 1) },
    uStrength: { value: strength },
  })
  const [material] = useState(() => {
    const m = new THREE.MeshStandardMaterial({ color: "#dfe2e6", roughness: 0.32, metalness: 0.1, envMapIntensity: 0.9 })
    m.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, uniforms.current)
      shader.fragmentShader = shader.fragmentShader
        .replace(
          "#include <common>",
          "#include <common>\nuniform sampler2D uRefl;\nuniform vec2 uRes;\nuniform float uStrength;",
        )
        .replace(
          "#include <dithering_fragment>",
          `#include <dithering_fragment>
          // reflet flouté : 9 lectures en croix autour du pixel
          vec2 uv = gl_FragCoord.xy / uRes;
          vec2 px = 4.0 / (uRes * ${SCALE.toFixed(2)});
          vec3 r = texture2D(uRefl, uv).rgb * 0.2;
          r += (texture2D(uRefl, uv + vec2(px.x, 0.0)).rgb + texture2D(uRefl, uv - vec2(px.x, 0.0)).rgb
              + texture2D(uRefl, uv + vec2(0.0, px.y)).rgb + texture2D(uRefl, uv - vec2(0.0, px.y)).rgb) * 0.12;
          r += (texture2D(uRefl, uv + px * 2.0).rgb + texture2D(uRefl, uv - px * 2.0).rgb
              + texture2D(uRefl, uv + vec2(px.x, -px.y) * 2.0).rgb + texture2D(uRefl, uv - vec2(px.x, -px.y) * 2.0).rgb) * 0.08;
          gl_FragColor.rgb = mix(gl_FragColor.rgb, r, uStrength * 0.6) + r * uStrength * 0.25;`,
        )
    }
    return m
  })
  useEffect(() => () => target.dispose(), [target])
  const camera = useThree((st) => st.camera)
  useEffect(() => {
    camera.layers.enable(NO_REFLECT)
  }, [camera])

  // le reflet est flou : le recalculer une image sur deux ne se voit pas, et divise son coût par deux
  const tick = useRef(0)
  useFrame(({ gl, scene, camera }) => {
    const mesh = floor.current
    if (!mesh) return
    tick.current++
    if (tick.current % 2 === 1 && target.width > 16) return
    const size = gl.getDrawingBufferSize(SIZE)
    uniforms.current.uRes.value.copy(size)
    const w = Math.max(16, Math.round(size.x * SCALE))
    const h = Math.max(16, Math.round(size.y * SCALE))
    if (target.width !== w || target.height !== h) target.setSize(w, h)

    // la scène retournée sous le sol, sans le sol lui-même ni recalcul des ombres
    const shadowUpdate = gl.shadowMap.needsUpdate
    gl.shadowMap.needsUpdate = false
    camera.layers.disable(NO_REFLECT)
    mesh.visible = false
    scene.scale.y = -1
    scene.updateMatrixWorld()
    gl.setRenderTarget(target)
    gl.clear()
    gl.render(scene, camera)
    gl.setRenderTarget(null)
    scene.scale.y = 1
    scene.updateMatrixWorld()
    mesh.visible = true
    camera.layers.enable(NO_REFLECT)
    gl.shadowMap.needsUpdate = shadowUpdate
  })

  return (
    <mesh ref={floor} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.001, 0]} receiveShadow material={material}>
      <planeGeometry args={[width, depth]} />
    </mesh>
  )
}
