"use client"

// Home V2 : le showroom Gradium en WebGL. La scène 3D + l'interface par-dessus (logo, retour, aide, chargement).

import { Environment, SoftShadows, useProgress } from "@react-three/drei"
import { Canvas } from "@react-three/fiber"
import { Bloom, EffectComposer, N8AO, ToneMapping } from "@react-three/postprocessing"
import { ToneMappingMode } from "postprocessing"
import Image from "next/image"
import Link from "next/link"
import { Suspense, useEffect, useState } from "react"
import * as THREE from "three"

import { pieces } from "@/lib/showroom"

import { CameraRig } from "./camera-rig"
import { Piece } from "./piece"
import { ShowroomModel } from "./showroom-model"

const FOG = "#eceef1"

function Lights() {
  // La lumière principale vise le panneau du tee (cible fixe sur le mur)
  const [target] = useState(() => new THREE.Object3D())
  return (
    <>
      {/* Ciel / sol : remplissage doux, un peu froid */}
      <hemisphereLight args={["#ffffff", "#c4c9cf", 0.12]} />
      {/* Lumière principale, haute et légèrement de côté : relief des plis + ombre portée sur le métal */}
      <primitive object={target} position={[0, 1.45, -2.55]} />
      <directionalLight
        position={[2.4, 3.6, 0.4]}
        target={target}
        intensity={1.5}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0004}
        shadow-normalBias={0.02}
        shadow-camera-left={-1.4}
        shadow-camera-right={1.4}
        shadow-camera-top={1.6}
        shadow-camera-bottom={-1.6}
        shadow-camera-near={0.5}
        shadow-camera-far={9}
      />
      {/* Studio photo blanc (Poly Haven « photo_studio_01 », CC0) : cyclo blanc + grandes boîtes à lumière,
          lumière douce et claire sur le tissu, reflets francs sur le métal */}
      <Environment files="/v2/studio.hdr" environmentIntensity={0.75} environmentRotation={[0, Math.PI * 0.6, 0]} />
    </>
  )
}

// Écran d'arrivée : même ton que le splash du site, se retire une fois les textures chargées
function Loader({ done }: { done: boolean }) {
  const { progress } = useProgress()
  return (
    <div
      className={`pointer-events-none fixed inset-0 z-30 flex flex-col items-center justify-center gap-3 bg-[#eceef1] transition-opacity duration-1000 ${
        done ? "opacity-0" : "opacity-100"
      }`}
    >
      <Image src="/shop/logo.svg" alt="Gradium" width={120} height={26} priority />
      <p className="font-favorit text-[12px] uppercase">/Welcome to the store</p>
      <p className="font-plex-mono text-[10px] text-black/50">{Math.round(progress)}%</p>
    </div>
  )
}

export function Showroom() {
  const [hovered, setHovered] = useState<string | null>(null)
  const [selected, setSelected] = useState<string | null>(null)
  const [ready, setReady] = useState(false)
  const { active, progress } = useProgress()

  // Petite pause après le chargement, puis la caméra entre dans la pièce
  useEffect(() => {
    if (active || progress < 100) return
    const t = setTimeout(() => setReady(true), 400)
    return () => clearTimeout(t)
  }, [active, progress])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setSelected(null)
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [])

  const focus = pieces.find((p) => p.product.id === selected)?.position ?? null

  return (
    <main className="fixed inset-0 bg-[#eceef1]">
      <Canvas
        dpr={[1, 2]}
        camera={{ fov: 40, near: 0.1, far: 60 }}
        gl={{ antialias: true }}
        shadows
        onPointerMissed={() => setSelected(null)}
      >
        <color attach="background" args={[FOG]} />
        <fog attach="fog" args={[FOG, 10, 24]} />
        {/* ombres aux bords doux, plus nettes près du tee (comme une vraie lampe) */}
        <SoftShadows size={18} samples={14} focus={0.6} />
        <Suspense fallback={null}>
          <Lights />
          <ShowroomModel />
          {pieces.map((piece, i) => (
            <Piece
              key={piece.product.id}
              piece={piece}
              index={i}
              hovered={hovered === piece.product.id}
              selected={selected === piece.product.id}
              onHover={setHovered}
              onSelect={setSelected}
            />
          ))}
        </Suspense>
        <CameraRig focus={focus} ready={ready} />
        <EffectComposer enableNormalPass={false}>
          {/* occlusion ambiante : le tissu s'assombrit dans les creux et contre le cintre */}
          <N8AO aoRadius={0.18} distanceFalloff={0.5} intensity={3} quality="high" />
          <Bloom luminanceThreshold={1.1} luminanceSmoothing={0.2} intensity={0.55} mipmapBlur radius={0.6} />
          <ToneMapping mode={ToneMappingMode.NEUTRAL} />
        </EffectComposer>
      </Canvas>

      {/* Interface */}
      <header className="pointer-events-none fixed inset-x-0 top-0 z-20 flex items-start justify-between p-5">
        <Image src="/store/logo.svg" alt="Gradium" width={110} height={24} priority />
        <Link
          href="/"
          className="pointer-events-auto bg-store-tag-dark px-2 py-[9px] font-favorit text-[12px] leading-none text-white uppercase"
        >
          Back to store
        </Link>
      </header>
      <Loader done={ready} />
    </main>
  )
}
