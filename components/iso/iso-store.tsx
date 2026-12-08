"use client"

// Home V3 : le showroom Gradium en vue isométrique. Survol = l'article grossit ; clic = la caméra
// se rapproche et la fiche produit (vraies photos) s'ouvre.

import { ContactShadows, Environment, Lightformer, PerformanceMonitor, SoftShadows, useProgress } from "@react-three/drei"
import { Canvas, useFrame, useThree } from "@react-three/fiber"
import { Bloom, EffectComposer, N8AO, Noise, ToneMapping } from "@react-three/postprocessing"
import { BlendFunction, ToneMappingMode } from "postprocessing"
import Image from "next/image"
import { Suspense, useEffect, useRef, useState } from "react"
import * as THREE from "three"

import { items, PLINTHS, RACK, STAGE, TABLE } from "@/lib/iso"

import { IsoCamera } from "./iso-camera"
import { IsoItem } from "./iso-item"
import { IsoRoom, type Spot } from "./iso-room"
import { pauseSound, playSound } from "./iso-sound"
import { GLASS_DARK, ProductSheet } from "./product-sheet"

const BG = "#e8eaed"



// Projecteurs sur l'ossature du plafond : position du projecteur → point visé
const TRACK_Y = STAGE.wall - 0.09
const LEFT_TRACK = -STAGE.x + STAGE.thick + 0.03
const BACK_TRACK = -STAGE.z + STAGE.thick + 0.03
const SPOTS: Spot[] = [
  { from: [LEFT_TRACK, TRACK_Y, -0.75], to: [0, RACK.barY - 0.4, RACK.z] }, // le tee, depuis la gauche
  { from: [0.55, TRACK_Y, BACK_TRACK], to: [0, RACK.barY - 0.6, RACK.z + 0.05] }, // le tee, contre-jour du dessus
  { from: [TABLE.x + 0.62, TRACK_Y, BACK_TRACK], to: [TABLE.x, TABLE.h, TABLE.z] }, // la table (à droite du montant)
  { from: [LEFT_TRACK, TRACK_Y, 1.25], to: [PLINTHS[1].x + 0.1, PLINTHS[1].h, PLINTHS[1].z] }, // les socles
]

function SpotLight({ spot, shadow, intensity }: { spot: Spot; shadow?: boolean; intensity: number }) {
  const [target] = useState(() => new THREE.Object3D())
  return (
    <>
      <primitive object={target} position={spot.to} />
      <spotLight
        position={spot.from}
        target={target}
        intensity={intensity}
        angle={0.42}
        penumbra={0.85}
        distance={6}
        decay={1.6}
        color="#fff8f0"
        castShadow={shadow}
        shadow-mapSize={[1024, 1024]}
        shadow-bias={-0.0003}
        shadow-normalBias={0.02}
      />
    </>
  )
}

// Le « HDRI » du showroom, construit dans la scène : un studio blanc avec un plafond de dalles lumineuses,
// des tubes en hauteur et de grands panneaux diffus sur les côtés. C'est lui qui donne les reflets du métal
// et la lumière douce qui enveloppe tout (comme dans un vrai lab éclairé par le plafond).
function StudioEnvironment() {
  // Le métal ne « lit » que s'il a quelque chose à refléter : un fond de studio gris moyen, et des
  // sources nettes (dalles, tubes, grandes boîtes à lumière verticales) séparées par du sombre.
  // Ce contraste donne aux profilés, au chrome et aux panneaux leurs reflets francs.
  return (
    // base : une vraie photo 360° de studio (Poly Haven, CC0) pour des reflets crédibles,
    // complétée par nos sources (dalles, tubes, voiles) qui sculptent l'alu
    <Environment files="/v3/studio.hdr" resolution={512} environmentIntensity={0.62}>
      {/* plafond : dalle diffuse, plus petite que la pièce pour laisser des bords sombres */}
      <Lightformer form="rect" intensity={2.4} position={[0, 6, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[5, 5, 1]} color="#ffffff" />
      {/* tubes LED en hauteur : reflets fins et nets sur l'alu */}
      {[-2.4, -0.8, 0.8, 2.4].map((z) => (
        <Lightformer key={z} form="rect" intensity={6} position={[0, 5, z]} rotation={[Math.PI / 2, 0, 0]} scale={[9, 0.14, 1]} color="#f4f8ff" />
      ))}
      {/* grands voiles diffus côté visiteurs : le fond clair que reflètent les panneaux d'alu */}
      <Lightformer form="rect" intensity={0.9} position={[7, 2.5, 0]} rotation={[0, -Math.PI / 2, 0]} scale={[12, 5, 1]} color="#ffffff" />
      <Lightformer form="rect" intensity={0.9} position={[0, 2.5, 7]} rotation={[0, Math.PI, 0]} scale={[12, 5, 1]} color="#ffffff" />
      {/* boîtes à lumière verticales côté visiteurs : les longs reflets sur les montants et les panneaux */}
      {[-3, 0, 3].map((z) => (
        <Lightformer key={`x${z}`} form="rect" intensity={2.6} position={[6.9, 2.5, z]} rotation={[0, -Math.PI / 2, 0]} scale={[1.2, 5, 1]} color="#ffffff" />
      ))}
      {[-3, 0, 3].map((x) => (
        <Lightformer key={`z${x}`} form="rect" intensity={2.4} position={[x, 2.5, 6.9]} rotation={[0, Math.PI, 0]} scale={[1.2, 5, 1]} color="#ffffff" />
      ))}
      {/* ce que reflètent les deux murs : la caméra les regarde de haut, leur reflet part donc vers le
          bas, en diagonale. Deux grands voiles placés là (et une bande nette) font briller l'alu */}
      <Lightformer form="rect" intensity={1.2} position={[-6, -1.5, 6]} rotation={[0.35, Math.PI * 0.75, 0]} scale={[10, 5, 1]} color="#ffffff" />
      <Lightformer form="rect" intensity={1.2} position={[6, -1.5, -6]} rotation={[0.35, -Math.PI * 0.25, 0]} scale={[10, 5, 1]} color="#ffffff" />
      <Lightformer form="rect" intensity={3.5} position={[-5.4, 0.2, 5.4]} rotation={[0.35, Math.PI * 0.75, 0]} scale={[10, 0.22, 1]} color="#f4f8ff" />
      <Lightformer form="rect" intensity={3.5} position={[5.4, 0.2, -5.4]} rotation={[0.35, -Math.PI * 0.25, 0]} scale={[10, 0.22, 1]} color="#f4f8ff" />
      {/* contre-jour doux derrière les murs (reflets sur le haut des profilés) */}
      <Lightformer form="rect" intensity={1.2} position={[-7, 3, -7]} rotation={[0, Math.PI / 4, 0]} scale={[6, 3, 1]} color="#eef2f8" />
      {/* sol : rebond sombre, il donne la base foncée des reflets métalliques */}
      <Lightformer form="rect" intensity={0.25} position={[0, -3, 0]} rotation={[-Math.PI / 2, 0, 0]} scale={[12, 12, 1]} color="#c9cfd8" />
    </Environment>
  )
}

function Lights() {
  const [target] = useState(() => new THREE.Object3D())
  return (
    <>
      <hemisphereLight args={["#ffffff", "#c4c9cf", 0.1]} />
      {/* lumière du plafond, presque à la verticale : les ombres tombent sous les objets, larges et douces */}
      <primitive object={target} position={[0, 0, 0]} />
      <directionalLight
        position={[0.9, 7, 1.4]}
        target={target}
        intensity={0.7}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0003}
        shadow-normalBias={0.03}
        shadow-camera-left={-3.2}
        shadow-camera-right={3.2}
        shadow-camera-top={3.2}
        shadow-camera-bottom={-3.2}
        shadow-camera-near={1}
        shadow-camera-far={12}
      />
      {/* projecteurs : le tee est mis en lumière, avec son ombre portée sur l'alu */}
      <SpotLight spot={SPOTS[0]} intensity={7} shadow />
      <SpotLight spot={SPOTS[1]} intensity={2.5} />
      <SpotLight spot={SPOTS[2]} intensity={4} />
      <SpotLight spot={SPOTS[3]} intensity={4} />
      <StudioEnvironment />
      {/* ombres de contact au sol, calculées une fois : sombres et nettes là où les pieds touchent,
          qui s'étalent et s'adoucissent en s'éloignant (comme sous un plafond lumineux). Recalculées
          en continu à basse résolution : léger, et toujours juste même si la scène finit de charger */}

    </>
  )
}

// Optimisation : les ombres ne sont recalculées que quand quelque chose bouge (survol du tee,
// chargement), pas à chaque image. Le reste du temps on réutilise la dernière carte d'ombres.
// 60 images par seconde au plus (les écrans 120 Hz des Mac doublaient le travail, sans rien de
// visible en plus) ; et plus rien quand la fiche produit est ouverte (la scène est floutée derrière)
function FrameCap({ paused }: { paused: boolean }) {
  const invalidate = useThree((st) => st.invalidate)
  useEffect(() => {
    if (paused) return
    let last = 0
    let id = requestAnimationFrame(function tick(now) {
      if (now - last >= 1000 / 60 - 2) {
        last = now
        invalidate()
      }
      id = requestAnimationFrame(tick)
    })
    return () => cancelAnimationFrame(id)
  }, [paused, invalidate])
  return null
}

function ShadowCache({ dirty }: { dirty: string }) {
  const until = useRef(0)
  useEffect(() => {
    until.current = performance.now() + 1600
  }, [dirty])
  useFrame(({ gl }) => {
    gl.shadowMap.autoUpdate = false
    if (performance.now() < until.current) gl.shadowMap.needsUpdate = true
  })
  return null
}

function Loader({ done }: { done: boolean }) {
  const { progress } = useProgress()
  return (
    <div
      className={`pointer-events-none fixed inset-0 z-30 flex flex-col items-center justify-center gap-3 bg-[#e8eaed] transition-opacity duration-1000 ${
        done ? "opacity-0" : "opacity-100"
      }`}
    >
      <Image src="/shop/logo.svg" alt="Gradium" width={120} height={26} priority />
      <p className="font-favorit text-[12px] text-black uppercase">/Welcome to the store</p>
      <p className="font-plex-mono text-[10px] text-black/50">{Math.round(progress)}%</p>
    </div>
  )
}

// Le son Gradium (celui de la première version), qui fait réagir la wave de la vitrine
function SoundToggle() {
  const [on, setOn] = useState(false)
  useEffect(() => () => pauseSound(), []) // on coupe le son en quittant la page
  const toggle = () => {
    if (on) {
      pauseSound()
      setOn(false)
    } else {
      playSound()
        .then(() => setOn(true))
        .catch(() => setOn(false))
    }
  }
  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={on}
      className={`fixed right-5 bottom-5 z-20 flex h-9 cursor-pointer items-center gap-3 rounded-full px-4 font-favorit text-[12px] text-white uppercase ${GLASS_DARK}`}
    >
      <span className="flex h-3 items-end gap-[2px]" aria-hidden>
        {[0.55, 1, 0.7, 0.85].map((hgt, i) => (
          <span
            key={i}
            className={`w-[2px] rounded-full bg-white ${on ? "animate-pulse" : ""}`}
            style={{ height: on ? `${hgt * 100}%` : "2px", animationDelay: `${i * 0.15}s` }}
          />
        ))}
      </span>
      Sound: {on ? "On" : "Off"}
    </button>
  )
}

export function IsoStore() {
  const [hovered, setHovered] = useState<string | null>(null)
  const [selected, setSelected] = useState<string | null>(null)
  const [sheetOpen, setSheetOpen] = useState(false)
  const [ready, setReady] = useState(false)
  const [dpr, setDpr] = useState(1.5)
  const { active, progress } = useProgress()

  useEffect(() => {
    if (active || progress < 100) return
    const t = setTimeout(() => setReady(true), 400)
    return () => clearTimeout(t)
  }, [active, progress])

  const item = items.find((i) => i.product.id === selected) ?? null
  // Clic : la fiche s'ouvre tout de suite, la caméra ne bouge pas
  // le survol est remis à zéro : la modale recouvre la scène, le tee ne reçoit jamais la sortie
  // de la souris, et il resterait grossi (avec le curseur main) à la fermeture
  const select = (id: string) => {
    setSelected(id)
    setSheetOpen(true)
    setHovered(null)
    document.body.style.cursor = ""
  }
  const close = () => {
    setSheetOpen(false)
    setSelected(null)
    setHovered(null)
  }

  return (
    <main className="fixed inset-0 bg-[#e8eaed]">
      <Canvas
        orthographic
        frameloop="demand"
        dpr={dpr}
        camera={{ position: [10, 8, 10], zoom: 100, near: 0.1, far: 80 }}
        gl={{ antialias: true }}
        // le verre de la wave fait rendre toute la pièce une 2e fois, derrière elle : à pleine
        // résolution c'était 80 % du coût de chaque image. Elle est petite et ne laisse voir qu'un
        // fond flou : un quart de la résolution suffit, sans différence visible
        onCreated={({ gl }) => {
          gl.transmissionResolutionScale = 0.25
        }}
        shadows
        onPointerMissed={() => setSelected(null)}
      >
        <color attach="background" args={[BG]} />
        {/* si la machine peine, on baisse la résolution du rendu */}
        <FrameCap paused={sheetOpen} />
        {/* si la machine peine vraiment, on baisse un peu la résolution (jamais sous 1,25 : en dessous c'est flou) */}
        <PerformanceMonitor onDecline={() => setDpr(1.25)} onIncline={() => setDpr(1.5)} />
        <ShadowCache dirty={`${hovered}|${selected}|${ready}|${progress}`} />
        <SoftShadows size={28} samples={10} focus={0.35} />
        <Suspense fallback={null}>
          <Lights />
          {/* recalculées sur 40 images quand quelque chose change (chargement, survol), puis figées */}
          <ContactShadows
            key={`${hovered}|${ready}`}
            position={[0, 0.003, 0]}
            scale={[STAGE.x * 2, STAGE.z * 2]}
            resolution={512}
            far={1.1}
            blur={2.2}
            opacity={0.8}
            color="#2e3440"
            frames={40}
          />
          <IsoRoom spots={SPOTS} />
          {items.map((it) => (
            <IsoItem
              key={it.product.id}
              item={it}
              hovered={hovered === it.product.id && !selected}
              onHover={setHovered}
              onSelect={select}
            />
          ))}
        </Suspense>
        <IsoCamera focus={null} ready={ready} />
        <EffectComposer enableNormalPass={false}>
          <N8AO aoRadius={0.3} distanceFalloff={0.6} intensity={2.2} quality="high" halfRes />
          <Bloom luminanceThreshold={1.1} luminanceSmoothing={0.2} intensity={0.5} mipmapBlur radius={0.6} />
          <ToneMapping mode={ToneMappingMode.NEUTRAL} />
          {/* grain photo très fin, à peine perceptible */}
          <Noise premultiply blendFunction={BlendFunction.SOFT_LIGHT} opacity={0.035} />
        </EffectComposer>
      </Canvas>

      <header className="pointer-events-none fixed top-0 left-0 z-20 flex flex-col gap-[30px] p-[17px]">
        <Image src="/store/logo.svg" alt="Gradium" width={116} height={25} priority />
        {/* la DA de la collection, comme dans la maquette Figma */}
        <div className="flex w-[286px] flex-col gap-[9px] font-favorit text-[8.3px] leading-[1.2] text-black uppercase">
          <p>Les pièces de base, t-shirt et sweat, sont en blanc et gris clair, comme le papier d&apos;une planche technique.</p>
          <p>
            La veste et les accessoires (casquette, sac, porte-clés, housse d&apos;ordinateur) sont en noir. Portés ensemble, ils
            ressortent nettement sur les hauts clairs : chaque accessoire devient un point d&apos;accent.
          </p>
          <p>
            Les illustrations reprennent le langage des planches scientifiques : schémas filaires, constructions géométriques,
            équations et annotations. Elles montrent ce qui se trouve derrière Gradium, c&apos;est-à-dire des modèles
            mathématiques du son, comme le grain de Gabor ou le principe d&apos;incertitude temps-fréquence. Le trait est fin et
            précis, sans décor, comme dans un carnet de laboratoire : la rigueur de la recherche devient un motif à porter.
          </p>
        </div>
      </header>
      {/* petit repère filaire en bas à gauche (maquette Figma) */}
      <Image
        src="/v3/lab-axes.svg"
        alt=""
        width={56}
        height={191}
        className="pointer-events-none fixed bottom-[21.5%] left-[16px] z-20"
      />
      <SoundToggle />
      <ProductSheet open={sheetOpen} item={item} onClose={close} />
      <Loader done={ready} />
    </main>
  )
}
