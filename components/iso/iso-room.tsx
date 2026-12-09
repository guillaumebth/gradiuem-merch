"use client"

// Le décor du showroom isométrique, d'après les refs (mur d'alu brossé, caissons lumineux, verre dépoli) :
// - estrade au sol en résine grise brillante, liseré LED ;
// - mur du fond en panneaux d'alu brossé, barre murale chromée, tablette en verre dépoli, tube LED ;
// - caissons lumineux cadrés d'alu (images floues rétroéclairées) sur montants ;
// - mur de gauche : cloison en verre dépoli rétroéclairée sur ossature alu, logo ;
// - ossature au plafond avec projecteurs ; table et socles en alu (vides pour l'instant).

import { RoundedBox, useGLTF } from "@react-three/drei"
import { useFrame, useLoader, useThree } from "@react-three/fiber"
import { useEffect, useRef, useState } from "react"
import * as THREE from "three"
import { SVGLoader } from "three/examples/jsm/loaders/SVGLoader.js"

import { CAP_H, CASE_H, FEATURE, PLINTHS, RACK, STAGE, TABLE } from "@/lib/iso"

import { blurShapesMaterial } from "./blur-shapes"
import { LabPosters } from "./lab-posters"
import { noReflect, ReflectiveFloor } from "./reflective-floor"
import { SoundVitrine } from "./sound-vitrine"
import { brushed, floorMarks, pedestalLabel, perforated, tableGlow } from "./iso-textures"
import { noiseMaterial } from "./noise-material"
import { soundLevel } from "./iso-sound"

const { x: X, z: Z, wall: H, thick: T } = STAGE
const BACK = -Z + T // face intérieure du mur du fond
const LEFT = -X + T // face intérieure du mur de gauche
const FRONT = BACK + FEATURE.depth // face de l'avancée du mur, derrière le portant
const SLAB = 0.04 // épaisseur du plateau de l'estrade

export type Spot = { from: [number, number, number]; to: [number, number, number] }
type Mats = ReturnType<typeof makeMaterials>

function makeMaterials() {
  const grain = brushed()
  return {
    // alu brossé des grands panneaux : stries, reflets étirés
    // alu satiné des grands panneaux : lisse, reflets doux (comme le mur des refs)
    panel: new THREE.MeshStandardMaterial({ color: "#f0f2f5", metalness: 0.6, roughness: 0.4, envMapIntensity: 1.3 }),
    brushed: new THREE.MeshStandardMaterial({ color: "#e6e9ec", metalness: 0.85, roughness: 0.22, envMapIntensity: 1.3 }),
    // profilés alu anodisé (cadres, montants, ossature)
    // alu satiné, sans stries (socles)
    satin: new THREE.MeshStandardMaterial({ color: "#eceef1", metalness: 0.75, roughness: 0.28, envMapIntensity: 1.25 }),
    alu: new THREE.MeshStandardMaterial({ color: "#e4e8ec", metalness: 0.88, roughness: 0.34, roughnessMap: grain, envMapIntensity: 1.5 }),
    // joint caoutchouc noir autour des faces lumineuses, fond de caisson en tôle laquée gris foncé
    gasket: new THREE.MeshStandardMaterial({ color: "#16171a", roughness: 0.75 }),
    tray: new THREE.MeshStandardMaterial({ color: "#8d9299", metalness: 0.5, roughness: 0.5, envMapIntensity: 1 }),
    chrome: new THREE.MeshStandardMaterial({ color: "#f4f5f7", metalness: 1, roughness: 0.05, envMapIntensity: 1.6 }),
    dark: new THREE.MeshStandardMaterial({ color: "#3a3e44", metalness: 0.6, roughness: 0.5 }),
    paint: new THREE.MeshStandardMaterial({ color: "#f3f4f6", roughness: 0.8, envMapIntensity: 0.7 }),
    // verre dépoli : laiteux et semi-transparent (sans « transmission », qui coûte une passe de rendu en plus)
    frosted: new THREE.MeshStandardMaterial({ color: "#f6f8fb", transparent: true, opacity: 0.55, roughness: 0.35, envMapIntensity: 1 }),
    acrylic: new THREE.MeshStandardMaterial({ color: "#ffffff", transparent: true, opacity: 0.72, roughness: 0.3, envMapIntensity: 1.1 }),
    led: new THREE.MeshStandardMaterial({ color: "#ffffff", emissive: "#eef4ff", emissiveIntensity: 3.2, toneMapped: false }),
    tableGlow: tableGlow(),
    // projecteurs : laqué blanc satiné, pièces techniques en graphite, cône intérieur noir
    lamp: new THREE.MeshStandardMaterial({ color: "#f1f2f4", metalness: 0.35, roughness: 0.32, envMapIntensity: 1.3 }),
    lampDark: new THREE.MeshStandardMaterial({ color: "#2c2f33", metalness: 0.7, roughness: 0.4 }),
    snoot: new THREE.MeshStandardMaterial({ color: "#0d0e10", roughness: 0.7, side: THREE.DoubleSide }),
    brick: new THREE.MeshStandardMaterial({ color: "#26282c", metalness: 0.1, roughness: 0.62, envMapIntensity: 0.8 }),
    label: new THREE.MeshStandardMaterial({ color: "#3a3d42", roughness: 0.4 }),
    // socles-vitrines : laque blanche mate, plexi
    pedestal: new THREE.MeshStandardMaterial({ color: "#eef0f3", roughness: 0.6, metalness: 0, envMapIntensity: 1 }),
    plexi: new THREE.MeshStandardMaterial({ color: "#f4f8fb", transparent: true, opacity: 0.16, roughness: 0.04, envMapIntensity: 1.6, depthWrite: false }),
    plexiEdge: new THREE.MeshStandardMaterial({ color: "#cfd8d8", transparent: true, opacity: 0.85, roughness: 0.1, envMapIntensity: 1.4 }),
    cable: new THREE.MeshStandardMaterial({ color: "#1c1e21", roughness: 0.55, metalness: 0 }),
    // dalle de verre épais : le dessus presque invisible, la tranche vert d'eau comme un vrai verre
    glassLid: new THREE.MeshPhysicalMaterial({ color: "#eef6f5", transparent: true, opacity: 0.2, roughness: 0.02, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 2, depthWrite: false }),
    glassEdge: new THREE.MeshPhysicalMaterial({ color: "#b4d3cd", transparent: true, opacity: 0.78, roughness: 0.05, metalness: 0, clearcoat: 1, envMapIntensity: 1.6 }),
  }
}

// Profilé carré entre deux points (montants, traverses, ossature)
function Bar({ from, to, size = 0.04, mat }: { from: [number, number, number]; to: [number, number, number]; size?: number; mat: THREE.Material }) {
  const a = new THREE.Vector3(...from)
  const b = new THREE.Vector3(...to)
  const mid = a.clone().add(b).multiplyScalar(0.5)
  const len = a.distanceTo(b)
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize())
  return (
    <RoundedBox castShadow receiveShadow args={[size, len, size]} radius={Math.min(0.004, size * 0.12)} smoothness={2} position={mid} quaternion={q} material={mat} />
  )
}

// Profilé de stand en alu extrudé (type 45×45) : un carré aux angles adoucis, une rainure en T
// au milieu de chaque face. Les rainures font des filets d'ombre nets sur toute la hauteur.
function slotProfile(size: number) {
  const s = size / 2
  const r = 0.003 // rayon des angles
  const slot = 0.009 // ouverture de la rainure
  const deep = 0.006 // profondeur
  const shape = new THREE.Shape()
  // on part du coin bas-gauche et on fait le tour, en creusant une rainure au milieu de chaque côté
  const side = (ax: number, ay: number, bx: number, by: number, nx: number, ny: number) => {
    const mx = (ax + bx) / 2
    const my = (ay + by) / 2
    const tx = (bx - ax) / (size - 2 * r)
    const ty = (by - ay) / (size - 2 * r)
    shape.lineTo(mx - tx * slot / 2, my - ty * slot / 2)
    shape.lineTo(mx - tx * slot / 2 - nx * deep, my - ty * slot / 2 - ny * deep)
    shape.lineTo(mx + tx * slot / 2 - nx * deep, my + ty * slot / 2 - ny * deep)
    shape.lineTo(mx + tx * slot / 2, my + ty * slot / 2)
    shape.lineTo(bx, by)
  }
  shape.moveTo(-s + r, -s)
  side(-s + r, -s, s - r, -s, 0, -1)
  shape.quadraticCurveTo(s, -s, s, -s + r)
  side(s, -s + r, s, s - r, 1, 0)
  shape.quadraticCurveTo(s, s, s - r, s)
  side(s - r, s, -s + r, s, 0, 1)
  shape.quadraticCurveTo(-s, s, -s, s - r)
  side(-s, s - r, -s, -s + r, -1, 0)
  shape.quadraticCurveTo(-s, -s, -s + r, -s)
  return shape
}

function SlotPost({ x, z, height, m, size = 0.045 }: { x: number; z: number; height: number; m: Mats; size?: number }) {
  const [geometry] = useState(() => {
    const g = new THREE.ExtrudeGeometry(slotProfile(size), { depth: height, bevelEnabled: false, curveSegments: 3 })
    g.rotateX(-Math.PI / 2) // extrudé vers le haut
    return g
  })
  return (
    <group position={[x, 0, z]}>
      <mesh castShadow receiveShadow geometry={geometry} material={m.alu} />
      {/* fond des rainures, plus sombre */}
      {[0, 1, 2, 3].map((i) => (
        <group key={i} rotation={[0, (i * Math.PI) / 2, 0]} position={[0, height / 2, 0]}>
          <mesh position={[0, 0, size / 2 - 0.0058]} material={m.lampDark}>
            <boxGeometry args={[0.0086, height - 0.002, 0.0004]} />
          </mesh>
        </group>
      ))}
    </group>
  )
}

// Signalétique au sol, imprimée comme un adhésif mat (voir floorMarks)
function FloorMarks() {
  const [material] = useState(
    () =>
      new THREE.MeshStandardMaterial({
        map: floorMarks(X, Z, PLINTHS, [
          { x: PLINTHS[0].x + 0.38, z: Z - 0.48, title: "ZONE 01 / ARCHIVE", sub: "GR-ARCHIVE 01—03 · COMING SOON" },
          { x: -0.78, z: RACK.z + 0.36, title: "ZONE 02 / GR-TEE", sub: "SOUND, MADE WEARABLE." },
          { x: TABLE.x - 0.42, z: TABLE.z + TABLE.d / 2 + 0.5, title: "ZONE 03 / TABLE", sub: "LAB OBJECTS · SOON" },
        ]),
        transparent: true,
        roughness: 0.7,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
      }),
  )
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.0016, 0]} receiveShadow material={material} onUpdate={noReflect}>
      <planeGeometry args={[X * 2, Z * 2]} />
    </mesh>
  )
}

function Stage({ m }: { m: Mats }) {
  return (
    <group>
      {/* plateau de l'estrade : 4 cm */}
      <mesh receiveShadow position={[0, -SLAB / 2, 0]} material={m.paint} onUpdate={noReflect}>
        <boxGeometry args={[X * 2, SLAB, Z * 2]} />
      </mesh>
      {/* sol en résine gris clair, satiné : il reflète vraiment la pièce, de façon diffuse */}
      <ReflectiveFloor width={X * 2} depth={Z * 2} />
      <FloorMarks />
      {/* filet LED sur la tranche, côtés visibles */}
      <mesh position={[X + 0.001, -SLAB / 2, 0]} material={m.led}>
        <boxGeometry args={[0.002, 0.006, Z * 2]} />
      </mesh>
      <mesh position={[0, -SLAB / 2, Z + 0.001]} material={m.led}>
        <boxGeometry args={[X * 2, 0.006, 0.002]} />
      </mesh>
    </group>
  )
}

// Mur du fond : structure sombre recouverte de panneaux d'alu brossé, joints creux de 6 mm
function BackWall({ m }: { m: Mats }) {
  const cols = 4
  const w = (X * 2 - T) / cols
  return (
    <group>
      <mesh receiveShadow castShadow position={[0, H / 2, -Z + T / 2]} material={m.paint}>
        <boxGeometry args={[X * 2, H, T]} />
      </mesh>
      {/* fond sombre des joints entre panneaux */}
      <mesh position={[-X / 2 + T / 2 + X / 2, H / 2, BACK + 0.001]} material={m.dark}>
        <planeGeometry args={[X * 2 - T, H]} />
      </mesh>
      {Array.from({ length: cols }, (_, i) => (
        <mesh key={i} receiveShadow position={[-X + T + w * (i + 0.5), H / 2 + 0.003, BACK + 0.004]} material={m.panel}>
          <boxGeometry args={[w - 0.006, H - 0.006, 0.008]} />
        </mesh>
      ))}
      {/* tranche supérieure du mur */}
      <mesh position={[0, H + 0.005, -Z + T / 2]} material={m.alu}>
        <boxGeometry args={[X * 2, 0.0042, T + 0.01]} />
      </mesh>
    </group>
  )
}

// Logo Gradium en volume : les tracés du SVG extrudés (les lettres ont une vraie tranche qui
// accroche la lumière et porte une ombre sur le verre)
const LOGO_W = 139 // taille du SVG (viewBox)
const LOGO_H = 30.49

function LogoLetters({ width, depth }: { width: number; depth: number }) {
  const svg = useLoader(SVGLoader, "/store/logo.svg")
  const k = width / LOGO_W
  const [geometry] = useState(() => {
    const shapes = svg.paths.flatMap((p) => SVGLoader.createShapes(p))
    const g = new THREE.ExtrudeGeometry(shapes, {
      depth: depth / k,
      bevelEnabled: true,
      bevelThickness: 0.15,
      bevelSize: 0.12,
      bevelSegments: 2,
      curveSegments: 10,
    })
    g.translate(-LOGO_W / 2, -LOGO_H / 2, 0)
    g.computeVertexNormals()
    return g
  })
  // face avant laquée noire, tranche en alu anodisé graphite : l'épaisseur se lit
  const [material] = useState(() => [
    new THREE.MeshStandardMaterial({ color: "#0c0d0f", roughness: 0.34, metalness: 0.2, envMapIntensity: 1.2 }),
    new THREE.MeshStandardMaterial({ color: "#8a9098", roughness: 0.3, metalness: 0.8, envMapIntensity: 1.4 }),
  ])
  // le SVG a l'axe y vers le bas : on le retourne
  return <mesh castShadow geometry={geometry} material={material} scale={[k, -k, k]} />
}

// Mur de gauche : cloison en verre dépoli rétroéclairée, ossature alu, logo
function GlassWall({ m }: { m: Mats }) {
  const bays = 4
  const span = Z * 2 - T
  const step = span / bays
  const z0 = -Z + T
  const gx = LEFT + 0.03 // plan du verre
  const [shapes] = useState(() => blurShapesMaterial(span, H - 0.1))
  const back = useRef<THREE.Mesh>(null)
  useFrame(({ clock }) => {
    const mat = back.current?.material
    if (mat instanceof THREE.ShaderMaterial) mat.uniforms.uTime.value = clock.elapsedTime
  })
  return (
    <group>
      <mesh receiveShadow position={[-X + T / 2, H / 2, 0]} material={m.paint}>
        <boxGeometry args={[T, H, Z * 2]} />
      </mesh>
      {/* le fond lumineux derrière le verre */}
      {/* … où passent des formes abstraites floues */}
      <mesh ref={back} position={[LEFT + 0.005, H / 2, z0 + span / 2]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[span, H - 0.1]} />
        <primitive object={shapes} attach="material" />
      </mesh>
      {/* les vitres */}
      {Array.from({ length: bays }, (_, i) => (
        <mesh key={i} position={[gx, H / 2, z0 + step * (i + 0.5)]} material={m.frosted}>
          <boxGeometry args={[0.008, H - 0.06, step - 0.03]} />
        </mesh>
      ))}
      {/* ossature : montants, traverses haute / basse / intermédiaire */}
      {Array.from({ length: bays + 1 }, (_, i) => (
        <Bar key={i} from={[gx, 0, z0 + step * i]} to={[gx, H, z0 + step * i]} size={0.025} mat={m.alu} />
      ))}
      {[0.012, 1.15, H - 0.012].map((y) => (
        <Bar key={y} from={[gx, y, z0]} to={[gx, y, Z]} size={0.025} mat={m.alu} />
      ))}
      {/* planches de labo épinglées devant le verre, devant les traverses */}
      <LabPosters x={gx + 0.016} />
      {/* logo en lettres découpées, posées sur le verre (laque noire satinée, 1,5 cm d'épaisseur) */}
      <group position={[gx + 0.0045, 2.42, 0.3]} rotation={[0, Math.PI / 2, 0]}>
        <LogoLetters width={0.8} depth={0.015} />
      </group>
    </group>
  )
}

// curseur « main » au survol d'un interrupteur
function setCursor(c: string) {
  document.body.style.cursor = c
}

// Mise sous tension douce : extinction rapide, rallumage avec quelques hoquets, comme un vrai tube
function powerStep(cur: number, on: boolean, t: number, since: number, delta: number) {
  if (!on) return Math.max(0, cur - delta * 9)
  const age = t - since
  if (age < 0.45) return Math.sin(age * 90) > 0.2 ? Math.min(1, 0.35 + age * 1.6) : 0.12
  return Math.min(1, cur + delta * 6)
}

// Halo coloré posé au sol (lumière d'un écran) : une tache gaussienne, ajoutée par-dessus le sol,
// absente du reflet
function FloorGlow({ color, x, z, width, depth, strength, power }: { color: string; x: number; z: number; width: number; depth: number; strength: number; power?: React.RefObject<number> }) {
  const glow = useRef<THREE.Mesh>(null)
  useFrame(() => {
    const mat = glow.current?.material
    if (power && mat instanceof THREE.ShaderMaterial) mat.uniforms.uStrength.value = strength * power.current
  })
  const [material] = useState(
    () =>
      new THREE.ShaderMaterial({
        uniforms: { uColor: { value: new THREE.Color(color) }, uStrength: { value: strength } },
        vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
        fragmentShader: `uniform vec3 uColor; uniform float uStrength; varying vec2 vUv;
          void main() {
            vec2 p = (vUv - vec2(0.5, 0.75)) * vec2(2.0, 2.6); // plus intense côté mur
            float a = exp(-dot(p, p) * 2.2);
            gl_FragColor = vec4(uColor * a * uStrength, 1.0);
          }`,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      }),
  )
  return (
    <mesh ref={glow} rotation={[-Math.PI / 2, 0, 0]} position={[x, 0.0022, z]} material={material} onUpdate={noReflect}>
      <planeGeometry args={[width, depth]} />
    </mesh>
  )
}

// Boucle vidéo d'une planche animée, branchée sur l'écran d'un caisson. Avec le son, elle s'accélère.
type Feed = { src: string; aspect: number; zoom: number; bg: number; tintMix: number }

// la vidéo et sa texture, branchées sur le matériau de l'écran dès sa création
function screenMaterial(tint: string, aspect: number, mode: 1 | 2 | 3, seed: number, feed?: Feed) {
  const material = noiseMaterial(tint, aspect, feed ? 0 : mode, seed)
  if (!feed) return { material, video: null }
  const video = document.createElement("video")
  video.src = feed.src
  video.muted = true
  video.loop = true
  video.playsInline = true
  video.crossOrigin = "anonymous"
  void video.play().catch(() => {})
  const texture = new THREE.VideoTexture(video)
  texture.colorSpace = THREE.SRGBColorSpace
  // la vidéo (1920 px) est très réduite sur l'écran : sans mipmaps, ses traits fins scintillent
  texture.generateMipmaps = true
  texture.minFilter = THREE.LinearMipmapLinearFilter
  texture.anisotropy = 4
  const u = material.uniforms
  u.uVideo.value = texture
  u.uVideoAspect.value = feed.aspect
  u.uZoom.value = feed.zoom
  u.uBg.value = feed.bg
  u.uTintMix.value = feed.tintMix
  return { material, video }
}

// Caisson lumineux : cadre en alu profond, face qui joue une planche animée, accroché à un montant
function Lightbox({
  m,
  position,
  size,
  seed,
  tint,
  feed,
  mode = 1,
  post,
  on = true,
}: {
  m: Mats
  position: [number, number, number]
  size: [number, number]
  seed: number
  tint: string // bleu ou rouge des illustrations
  feed?: Feed // une planche animée en vidéo ; sinon une planche tracée en direct
  mode?: 1 | 2 | 3 // 1 = Lissajous, 2 = bruit qui coule, 3 = spirale d'or
  on?: boolean // allumé (l'interrupteur de son câble)
  post?: number // x du montant (sol → haut du mur), derrière le caisson
}) {
  const [{ material: screen, video }] = useState(() => screenMaterial(tint, size[0] / size[1], mode, seed, feed))
  // la planche animée s'accélère avec le son
  const player = useRef(video)
  const rate = useRef(1)
  useEffect(() => {
    const v = player.current
    return () => v?.pause()
  }, [])
  const face = useRef<THREE.Mesh>(null)
  // le bruit coule ; quand le son joue, il accélère et s'intensifie avec le volume
  const phase = useRef(seed)
  const power = useRef(1)
  const switched = useRef({ on, at: -10 })
  useFrame(({ clock }, delta) => {
    const mat = face.current?.material
    if (!(mat instanceof THREE.ShaderMaterial)) return
    const t = clock.elapsedTime
    if (switched.current.on !== on) switched.current = { on, at: t }
    power.current = powerStep(power.current, on, t, switched.current.at, Math.min(delta, 0.1))
    mat.uniforms.uPower.value = power.current
    const level = soundLevel()
    phase.current += Math.min(delta, 0.1) * (1 + level * 5)
    mat.uniforms.uTime.value = phase.current
    mat.uniforms.uLevel.value = level
    // tant que la vidéo n'a pas d'image, l'écran reste blanc (pas d'aplat de couleur au chargement)
    if (player.current) mat.uniforms.uReady.value = player.current.readyState >= 2 ? 1 : 0
    const goal = 1 + level * 0.9
    if (player.current && Math.abs(goal - rate.current) > 0.08) {
      rate.current = goal
      player.current.playbackRate = goal
    }
  })
  const [w, h] = size
  const d = 0.08
  const f = 0.025
  const z = position[2]
  return (
    <group>
      {/* montant : s'arrête sous le rail d'éclairage, avec un embout */}
      {post !== undefined && (
        <>
          <SlotPost x={post} z={z - d / 2 - 0.03} height={H - 0.075} m={m} />
          <mesh position={[post, H - 0.072, z - d / 2 - 0.03]} material={m.lampDark}>
            <boxGeometry args={[0.047, 0.006, 0.047]} />
          </mesh>
        </>
      )}
      <group position={position}>
        {/* face lumineuse, en retrait derrière la lèvre du cadre */}
        <mesh ref={face} position={[0, 0, d / 2 - 0.012]} material={screen}>
          <planeGeometry args={[w - f * 2, h - f * 2]} />
        </mesh>
        {/* joint caoutchouc entre la face et le cadre */}
        {[
          [0, h / 2 - f - 0.003, w - f * 2, 0.006],
          [0, -h / 2 + f + 0.003, w - f * 2, 0.006],
        ].map(([x, y, sw, sh], i) => (
          <mesh key={`gh${i}`} position={[x, y, d / 2 - 0.011]} material={m.gasket}>
            <boxGeometry args={[sw, sh, 0.004]} />
          </mesh>
        ))}
        {[-1, 1].map((s) => (
          <mesh key={`gv${s}`} position={[s * (w / 2 - f - 0.003), 0, d / 2 - 0.011]} material={m.gasket}>
            <boxGeometry args={[0.006, h - f * 2, 0.004]} />
          </mesh>
        ))}
        {/* cadre en profilé alu, arêtes adoucies qui accrochent la lumière */}
        <RoundedBox castShadow args={[w, f, d]} radius={0.005} smoothness={3} position={[0, h / 2 - f / 2, 0]} material={m.alu} />
        <RoundedBox castShadow args={[w, f, d]} radius={0.005} smoothness={3} position={[0, -h / 2 + f / 2, 0]} material={m.alu} />
        <RoundedBox castShadow args={[f, h - f * 2 + 0.002, d]} radius={0.005} smoothness={3} position={[-w / 2 + f / 2, 0, 0]} material={m.alu} />
        <RoundedBox castShadow args={[f, h - f * 2 + 0.002, d]} radius={0.005} smoothness={3} position={[w / 2 - f / 2, 0, 0]} material={m.alu} />
        {/* filet d'ombre entre les profilés (onglets) */}
        {[-1, 1].flatMap((sx) =>
          [-1, 1].map((sy) => (
            <mesh key={`j${sx}${sy}`} position={[sx * (w / 2 - f / 2), sy * (h / 2 - f), d / 2 + 0.0004]} material={m.gasket}>
              <boxGeometry args={[f - 0.004, 0.0012, 0.0008]} />
            </mesh>
          )),
        )}
        {/* caisson arrière en tôle, plus étroit que le cadre */}
        <mesh castShadow position={[0, 0, -d / 2 - 0.018]} material={m.tray}>
          <boxGeometry args={[w - 0.05, h - 0.05, 0.036]} />
        </mesh>
        {/* pattes de fixation vers le mur / le montant */}
        {[-1, 1].map((s) => (
          <mesh key={`b${s}`} castShadow position={[0, s * (h / 2 - 0.07), -d / 2 - 0.05]} material={m.lampDark}>
            <boxGeometry args={[w * 0.5, 0.022, 0.03]} />
          </mesh>
        ))}
        {/* vis de façade aux coins */}
        {[-1, 1].flatMap((sx) =>
          [-1, 1].map((sy) => (
            <mesh
              key={`v${sx}${sy}`}
              position={[sx * (w / 2 - f / 2), sy * (h / 2 - f / 2), d / 2 + 0.0008]}
              rotation={[Math.PI / 2, 0, 0]}
              material={m.chrome}
            >
              <cylinderGeometry args={[0.0035, 0.0035, 0.0016, 12]} />
            </mesh>
          )),
        )}
        {/* petite plaque et voyant d'état sur la traverse basse */}
        <mesh position={[w / 2 - f - 0.05, -h / 2 + f / 2, d / 2 + 0.0006]} material={m.gasket}>
          <boxGeometry args={[0.05, 0.011, 0.001]} />
        </mesh>
        <mesh position={[w / 2 - f - 0.012, -h / 2 + f / 2, d / 2 + 0.0012]} material={m.led}>
          <circleGeometry args={[0.0022, 12]} />
        </mesh>
      </group>
      {/* la lumière de l'écran au sol, devant lui : un halo peint, doux, sans bord net */}
      <FloorGlow color={tint} x={position[0]} z={z + 0.55} width={w * 1.9} depth={1.1} strength={0.22 * Math.min(1, w * h * 2.2)} power={power} />
    </group>
  )
}

// L'avancée du mur derrière le portant : une armature en tubes d'alu carrés, tenue au mur par
// des entretoises, qui porte une tôle d'alu perforée (trous en quinconce). On voit le mur à travers
// les trous, éclairé par un filet LED caché dans le haut de l'armature.
const PITCH = 0.06 // pas des perforations

function FeatureWall({ m }: { m: Mats }) {
  const { x0, x1, h } = FEATURE
  const w = x1 - x0
  const cx = (x0 + x1) / 2
  const tube = 0.035
  const zf = FRONT - tube / 2 // plan de l'armature
  const inner = w - tube * 2
  const innerH = h - tube * 2
  const [sheet] = useState(() => {
    const alpha = perforated()
    alpha.repeat.set(inner / PITCH, innerH / PITCH)
    return new THREE.MeshStandardMaterial({
      color: "#dde1e6",
      metalness: 0.85,
      roughness: 0.32,
      envMapIntensity: 1.4,
      alphaMap: alpha,
      alphaTest: 0.5,
      alphaToCoverage: true, // bords des trous lissés, pas de scintillement
      side: THREE.DoubleSide,
    })
  })
  return (
    <group>
      {/* montants et traverses */}
      {[x0 + tube / 2, x1 - tube / 2].map((x) => (
        <Bar key={x} from={[x, 0, zf]} to={[x, h, zf]} size={tube} mat={m.alu} />
      ))}
      {[tube / 2, h - tube / 2, h * 0.5].map((y) => (
        <Bar key={y} from={[x0 + tube, y, zf]} to={[x1 - tube, y, zf]} size={y === h * 0.5 ? 0.02 : tube} mat={m.alu} />
      ))}
      {/* entretoises vers le mur, avec platines */}
      {[x0 + tube / 2, x1 - tube / 2].flatMap((x) =>
        [0.35, h - 0.35].map((y) => (
          <group key={`${x}${y}`}>
            <Bar from={[x, y, BACK + 0.008]} to={[x, y, zf - tube / 2]} size={0.018} mat={m.lampDark} />
            <mesh position={[x, y, BACK + 0.011]} material={m.alu}>
              <boxGeometry args={[0.06, 0.06, 0.006]} />
            </mesh>
          </group>
        )),
      )}
      {/* platines au sol */}
      {[x0 + tube / 2, x1 - tube / 2].map((x) => (
        <mesh key={x} castShadow receiveShadow position={[x, 0.003, zf]} material={m.lampDark}>
          <boxGeometry args={[0.07, 0.006, 0.07]} />
        </mesh>
      ))}
      {/* la tôle perforée, posée sur la face avant de l'armature */}
      <mesh castShadow receiveShadow position={[cx, h / 2, FRONT - 0.002]} material={sheet}>
        <planeGeometry args={[inner + 0.01, innerH + 0.01]} />
      </mesh>
      {/* filet LED caché derrière la traverse haute : il éclaire le mur derrière la tôle */}
      <mesh position={[cx, h - tube - 0.01, zf - tube / 2 - 0.006]} material={m.led}>
        <boxGeometry args={[inner - 0.04, 0.006, 0.006]} />
      </mesh>
      <Wash color="#eef3ff" position={[cx, h * 0.62, BACK + 0.0095]} rotation={0} width={inner * 1.6} height={h * 0.95} />
    </group>
  )
}

// Câble d'alimentation : sort du bas d'un caisson, pend, touche le sol et traîne un peu,
// jusqu'à un bloc d'alimentation posé par terre, d'où repart un câble plus court vers le mur
// La courbe lissée peut plonger un peu sous le sol dans les virages serrés (au pied des murs) :
// on la ré-échantillonne en gardant chaque point au-dessus du sol (rayon du câble + 0,5 mm)
function aboveFloor(curve: THREE.Curve<THREE.Vector3>, r: number) {
  const pts = curve.getSpacedPoints(160).map((p) => p.setY(Math.max(p.y, r + 0.0005)))
  return new THREE.CatmullRomCurve3(pts, false, "catmullrom", 0.2)
}

// Prise murale basse (mur du fond) : plaque blanche, fiche noire enfoncée, le câble y remonte du sol
const SOCKET_Y = 0.11
function WallSocket({ m, x }: { m: Mats; x: number }) {
  return (
    <group position={[x, SOCKET_Y, BACK]}>
      <RoundedBox args={[0.074, 0.074, 0.01]} radius={0.006} smoothness={3} position={[0, 0, 0.005]} castShadow material={m.lamp} />
      {/* fiche : corps cylindrique, puis le manchon qui part vers le bas */}
      <mesh position={[0, 0, 0.022]} rotation={[Math.PI / 2, 0, 0]} castShadow material={m.brick}>
        <cylinderGeometry args={[0.018, 0.019, 0.026, 24]} />
      </mesh>
      <mesh position={[0, -0.022, 0.024]} castShadow material={m.cable}>
        <cylinderGeometry args={[0.0058, 0.0075, 0.02, 12]} />
      </mesh>
    </group>
  )
}

// Boîtier de prise encastré dans le sol (au pied de la cloison vitrée) : couvercle alu entrouvert
function FloorSocket({ m, x, z }: { m: Mats; x: number; z: number }) {
  return (
    <group position={[x, 0, z]}>
      <mesh position={[0, 0.0025, 0]} receiveShadow material={m.alu}>
        <boxGeometry args={[0.1, 0.005, 0.1]} />
      </mesh>
      <mesh position={[0, 0.0052, 0.012]} material={m.gasket}>
        <boxGeometry args={[0.07, 0.0006, 0.04]} />
      </mesh>
      {/* couvercle relevé, posé sur le câble */}
      <mesh position={[0, 0.012, -0.03]} rotation={[0.32, 0, 0]} castShadow material={m.alu}>
        <boxGeometry args={[0.08, 0.004, 0.036]} />
      </mesh>
    </group>
  )
}

function Cable({
  m,
  points,
  out,
  socket,
  on = true,
  onToggle,
}: {
  m: Mats
  points: [number, number, number][]
  out?: [number, number, number][]
  socket?: "wall" | "floor" // le câble sortant finit branché : prise au mur du fond, ou boîtier de sol
  on?: boolean
  onToggle?: () => void // le boîtier est un interrupteur : un clic éteint / rallume l'appareil
}) {
  // le bloc se place dans le prolongement du câble, orienté comme lui
  const end = new THREE.Vector3(...points[points.length - 1])
  const prev = new THREE.Vector3(...points[points.length - 2])
  const dir = end.clone().sub(prev).setY(0).normalize()
  const L = 0.078 // longueur du bloc
  const center = end.clone().addScaledVector(dir, 0.012 + L / 2)
  const yaw = Math.atan2(-dir.z, dir.x)
  const [geometry] = useState(() => {
    const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), false, "centripetal")
    return new THREE.TubeGeometry(aboveFloor(curve, 0.0042), 96, 0.0042, 8, false)
  })
  const [outGeometry] = useState(() => {
    if (!out) return null
    const start = center.clone().addScaledVector(dir, L / 2 + 0.012).setY(0.0042)
    const pts = out.map((p) => new THREE.Vector3(...p))
    const last = pts[pts.length - 1]
    if (socket === "wall") {
      // il arrive au pied du mur, puis remonte jusque sous la fiche
      last.set(last.x, 0.0042, BACK + 0.05)
      pts.push(new THREE.Vector3(last.x, 0.03, BACK + 0.028), new THREE.Vector3(last.x, SOCKET_Y - 0.03, BACK + 0.024))
    }
    const curve = new THREE.CatmullRomCurve3([start, ...pts], false, "centripetal")
    return new THREE.TubeGeometry(aboveFloor(curve, 0.0038), 64, 0.0038, 8, false)
  })
  return (
    <group>
      <mesh castShadow geometry={geometry} material={m.cable} />
      {outGeometry && <mesh castShadow geometry={outGeometry} material={m.cable} />}
      {out && socket === "wall" && <WallSocket m={m} x={out[out.length - 1][0]} />}
      {out && socket === "floor" && <FloorSocket m={m} x={out[out.length - 1][0]} z={out[out.length - 1][2]} />}
      <group
        position={[center.x, 0, center.z]}
        rotation={[0, yaw, 0]}
        onClick={
          onToggle &&
          ((e) => {
            e.stopPropagation()
            onToggle()
          })
        }
        onPointerOver={onToggle && ((e) => (e.stopPropagation(), setCursor("pointer")))}
        onPointerOut={onToggle && (() => setCursor(""))}
      >
        {/* boîtier aux arêtes arrondies, graphite mat */}
        <RoundedBox args={[L, 0.03, 0.046]} radius={0.007} smoothness={3} position={[0, 0.015, 0]} castShadow receiveShadow material={m.brick} />
        {/* ligne de joint entre les deux coques */}
        <mesh position={[0, 0.0105, 0]} material={m.cable}>
          <boxGeometry args={[L + 0.0004, 0.0012, 0.0464]} />
        </mesh>
        {/* étiquette en relief et petit témoin lumineux sur le dessus */}
        <mesh position={[-0.008, 0.0302, 0]} rotation={[-Math.PI / 2, 0, 0]} material={m.label}>
          <planeGeometry args={[0.032, 0.022]} />
        </mesh>
        <mesh position={[0.026, 0.0303, 0.012]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[0.0022, 12]} />
          {/* témoin : bleu allumé, rouge éteint */}
          <meshBasicMaterial color={on ? [0.6, 1.8, 2.4] : [2.2, 0.12, 0.1]} toneMapped={false} />
        </mesh>
        {/* serre-câbles aux deux bouts */}
        {[-1, 1].map((sx) => (
          <mesh key={sx} position={[sx * (L / 2 + 0.006), 0.0045, 0]} rotation={[0, 0, Math.PI / 2]} material={m.cable}>
            <cylinderGeometry args={[0.0045, 0.0062, 0.013, 12]} />
          </mesh>
        ))}
      </group>
    </group>
  )
}

// Halo d'un néon sur un mur : bande verticale lumineuse, très douce sur les bords, ajoutée par-dessus
function Wash({
  color,
  position,
  rotation,
  width,
  height,
  tube = 0.5,
  level,
}: {
  level?: React.RefObject<number> // intensité du néon (grésillement), 1 = normal
  color: string
  position: [number, number, number]
  rotation: number
  width: number
  height: number
  tube?: number // position du tube sur la largeur (0 → 1) : le halo s'arrête net au bout du mur
}) {
  const [material] = useState(
    () =>
      new THREE.ShaderMaterial({
        uniforms: { uColor: { value: new THREE.Color(color) }, uTube: { value: tube }, uWidth: { value: width }, uLevel: { value: 1 } },
        vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
        fragmentShader: `uniform vec3 uColor; uniform float uTube; uniform float uWidth; uniform float uLevel; varying vec2 vUv;
          void main() {
            float x = (vUv.x - uTube) * uWidth / 0.55;
            float y = (vUv.y - 0.5) * 2.0;
            float a = exp(-x * x * 9.0) * 0.75 + exp(-x * x * 60.0) * 0.5; // large halo + cœur plus net
            a *= smoothstep(1.0, 0.55, abs(y));
            gl_FragColor = vec4(uColor * a * 0.42 * uLevel, 1.0);
          }`,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      }),
  )
  const mesh = useRef<THREE.Mesh>(null)
  useFrame(() => {
    const mat = mesh.current?.material
    if (level && mat instanceof THREE.ShaderMaterial) mat.uniforms.uLevel.value = level.current
  })
  return (
    <mesh ref={mesh} position={position} rotation={[0, rotation, 0]} material={material}>
      <planeGeometry args={[width, height]} />
    </mesh>
  )
}

// Néon vertical posé dans un coin : tube lumineux entre deux embouts alu, sur un petit pied.
// Sa lumière sur les murs est un halo peint (pas de lampe : pas de taches rondes, rien à calculer) ;
// le câble part au sol.
function Neon({
  m,
  x,
  z,
  color,
  glow,
  cable,
  out,
  walls,
  socket,
}: {
  m: Mats
  x: number
  z: number
  color: string // couleur de la lumière projetée
  glow: [number, number, number] // couleur du tube (> 1 : il brille)
  cable: [number, number, number][]
  out?: [number, number, number][]
  walls: ("back" | "left")[] // murs proches, qui reçoivent le halo
  socket?: "wall" | "floor"
}) {
  const len = 2.15
  const y0 = 0.1
  // De temps en temps (toutes les 8 à 25 s), le tube grésille : une rafale de micro-coupures
  // pendant moins d'une seconde, comme un starter fatigué. Tout suit : tube, gaine, halo sur les murs.
  const level = useRef(1)
  const flick = useRef({ next: 4 + (Math.abs(x * 7.3 + z * 3.1) % 1) * 14, until: 0, hold: 0 }) // premier grésillement décalé d'un néon à l'autre
  const core = useRef<THREE.Mesh>(null)
  const sleeve = useRef<THREE.Mesh>(null)
  // interrupteur sur son câble
  const [on, setOn] = useState(true)
  const power = useRef(1)
  const switched = useRef({ on, at: -10 })
  useFrame(({ clock }, delta) => {
    if (switched.current.on !== on) switched.current = { on, at: clock.elapsedTime }
    power.current = powerStep(power.current, on, clock.elapsedTime, switched.current.at, Math.min(delta, 0.1))
    const t = clock.elapsedTime
    const f = flick.current
    if (t > f.next) {
      f.until = t + 0.35 + Math.random() * 0.7
      f.next = t + 8 + Math.random() * 17
    }
    let target = 1
    if (t < f.until) {
      // nouvelle valeur toutes les 30 à 90 ms : allumé, à moitié, ou presque éteint
      if (t > f.hold) {
        const r = Math.random()
        level.current = r < 0.35 ? 0.08 : r < 0.55 ? 0.5 : 1
        f.hold = t + 0.03 + Math.random() * 0.06
      }
      target = level.current
    }
    target *= power.current
    level.current = target
    const coreMat = core.current?.material
    if (coreMat instanceof THREE.MeshBasicMaterial) coreMat.color.setRGB(glow[0] * target, glow[1] * target, glow[2] * target)
    const sleeveMat = sleeve.current?.material
    if (sleeveMat instanceof THREE.MeshBasicMaterial) sleeveMat.opacity = 0.55 * (0.3 + 0.7 * target)
    // tube éteint : du verre laiteux, pas un trait noir
    if (coreMat instanceof THREE.MeshBasicMaterial && target < 0.3) coreMat.color.setRGB(0.75, 0.76, 0.78).multiplyScalar(1 - target).add(new THREE.Color(glow[0] * target, glow[1] * target, glow[2] * target))
  })
  return (
    <group>
      <group position={[x, 0, z]}>
        {/* pied */}
        <mesh castShadow receiveShadow position={[0, 0.012, 0]} material={m.dark}>
          <cylinderGeometry args={[0.05, 0.055, 0.024, 24]} />
        </mesh>
        <mesh position={[0, y0 / 2, 0]} material={m.alu}>
          <cylinderGeometry args={[0.008, 0.008, y0, 12]} />
        </mesh>
        {/* embouts */}
        {[y0, y0 + len].map((y) => (
          <mesh key={y} position={[0, y, 0]} material={m.alu}>
            <cylinderGeometry args={[0.017, 0.017, 0.05, 16]} />
          </mesh>
        ))}
        {/* tube : cœur lumineux dans une gaine dépolie */}
        <mesh ref={core} position={[0, y0 + len / 2, 0]}>
          <cylinderGeometry args={[0.008, 0.008, len - 0.05, 12]} />
          <meshBasicMaterial color={glow} toneMapped={false} />
        </mesh>
        <mesh ref={sleeve} position={[0, y0 + len / 2, 0]}>
          <cylinderGeometry args={[0.0135, 0.0135, len - 0.05, 20, 1, true]} />
          <meshBasicMaterial color={glow.map((c) => c * 0.55) as [number, number, number]} transparent opacity={0.55} toneMapped={false} depthWrite={false} />
        </mesh>
      </group>
      {/* la lumière du tube sur les murs : un halo étiré sur toute sa hauteur (peint, sans lampe) */}
      {walls.map((w) => {
        // la bande s'étend de 55 cm de chaque côté du tube, sans dépasser le bout du mur
        const reach = 0.55
        if (w === "back") {
          const x0 = Math.max(x - reach, -X)
          const x1 = Math.min(x + reach, X)
          return (
            <Wash key={w} level={level} color={color} position={[(x0 + x1) / 2, y0 + len / 2, BACK + 0.0095]} rotation={0} width={x1 - x0} height={len + 0.5} tube={(x - x0) / (x1 - x0)} />
          )
        }
        // mur de gauche : le plan est tourné, sa largeur va de +z vers −z
        const z1 = Math.min(z + reach, Z)
        const z0 = Math.max(z - reach, -Z)
        return (
          <Wash key={w} level={level} color={color} position={[LEFT + 0.036, y0 + len / 2, (z0 + z1) / 2]} rotation={Math.PI / 2} width={z1 - z0} height={len + 0.5} tube={(z1 - z) / (z1 - z0)} />
        )
      })}
      <Cable m={m} points={cable} out={out} socket={socket} on={on} onToggle={() => setOn((v) => !v)} />
    </group>
  )
}

// Barre murale (comme dans les refs) : tube chromé tenu par deux équerres vissées au mur
function WallRail({ m }: { m: Mats }) {
  const { x0, x1, z, barY } = RACK
  const r = 0.014
  return (
    <group>
      <mesh castShadow position={[(x0 + x1) / 2, barY, z]} rotation={[0, 0, Math.PI / 2]} material={m.chrome}>
        <cylinderGeometry args={[r, r, x1 - x0, 24]} />
      </mesh>
      {[x0, x1].map((x) => (
        <group key={x}>
          <Bar from={[x, barY, FRONT]} to={[x, barY, z]} size={0.022} mat={m.alu} />
          <mesh position={[x, barY, FRONT + 0.0042]} rotation={[Math.PI / 2, 0, 0]} material={m.alu}>
            <cylinderGeometry args={[0.03, 0.03, 0.01, 24]} />
          </mesh>
          <mesh position={[x + Math.sign(x) * 0.012, barY, z]} rotation={[0, 0, Math.PI / 2]} material={m.chrome}>
            <cylinderGeometry args={[r * 1.4, r * 1.4, 0.024, 24]} />
          </mesh>
        </group>
      ))}
    </group>
  )
}

// Tablette en verre dépoli sur deux équerres, sous la barre (vide pour l'instant)
function Shelf({ m, x, y, w }: { m: Mats; x: number; y: number; w: number }) {
  const d = 0.3
  return (
    <group>
      <mesh castShadow receiveShadow position={[x, y, FRONT + d / 2]} material={m.acrylic}>
        <boxGeometry args={[w, 0.022, d]} />
      </mesh>
      {[-1, 1].map((s) => (
        <Bar key={s} from={[x + s * w * 0.32, y - 0.012, FRONT]} to={[x + s * w * 0.32, y - 0.012, FRONT + d * 0.8]} size={0.02} mat={m.alu} />
      ))}
    </group>
  )
}

// Projecteur sur rail, modélisé comme un vrai : adaptateur clipsé dans le rail, étrier en U qui
// tourne sur l'axe vertical, corps cylindrique qui bascule dans l'étrier (axe de pivot visible),
// ailettes de refroidissement à l'arrière, bague avant, cône anti-éblouissement et lentille.
function TrackSpot({ m, spot }: { m: Mats; spot: Spot }) {
  const dir = new THREE.Vector3(...spot.to).sub(new THREE.Vector3(...spot.from)).normalize()
  const yaw = Math.atan2(dir.x, dir.z)
  const pitch = -Math.acos(THREE.MathUtils.clamp(-dir.y, -1, 1)) // angle depuis la verticale
  const R = 0.033 // rayon du corps
  const PIVOT = -0.062
  const ARM = 0.042 // demi-écart des bras de l'étrier
  return (
    <group position={spot.from}>
      {/* adaptateur dans le rail, tige */}
      <mesh position={[0, 0.03, 0]} material={m.dark}>
        <boxGeometry args={[0.026, 0.026, 0.06]} />
      </mesh>
      <mesh position={[0, 0.03, 0.033]} material={m.dark}>
        <boxGeometry args={[0.018, 0.012, 0.008]} />
      </mesh>
      <mesh position={[0, 0.008, 0]} material={m.lampDark}>
        <cylinderGeometry args={[0.007, 0.007, 0.02, 12]} />
      </mesh>
      <group rotation={[0, yaw, 0]}>
        {/* étrier en U */}
        <mesh position={[0, -0.002, 0]} material={m.lamp}>
          <boxGeometry args={[ARM * 2 + 0.008, 0.006, 0.014]} />
        </mesh>
        {[-1, 1].map((sx) => (
          <mesh key={sx} position={[sx * ARM, PIVOT / 2 - 0.003, 0]} material={m.lamp}>
            <boxGeometry args={[0.006, -PIVOT + 0.004, 0.014]} />
          </mesh>
        ))}
        {/* le corps bascule autour de l'axe de pivot */}
        <group position={[0, PIVOT, 0]} rotation={[pitch, 0, 0]}>
          {/* axe et molettes de serrage */}
          <mesh rotation={[0, 0, Math.PI / 2]} material={m.lampDark}>
            <cylinderGeometry args={[0.006, 0.006, ARM * 2 + 0.016, 12]} />
          </mesh>
          {[-1, 1].map((sx) => (
            <mesh key={sx} position={[sx * (ARM + 0.008), 0, 0]} rotation={[0, 0, Math.PI / 2]} material={m.lampDark}>
              <cylinderGeometry args={[0.011, 0.011, 0.006, 16]} />
            </mesh>
          ))}
          {/* capot arrière */}
          <mesh position={[0, 0.047, 0]} material={m.lamp}>
            <cylinderGeometry args={[R * 0.82, R * 0.95, 0.01, 32]} />
          </mesh>
          {/* ailettes de refroidissement */}
          {[0.036, 0.028, 0.02, 0.012].map((y) => (
            <mesh key={y} position={[0, y, 0]} material={m.lampDark}>
              <cylinderGeometry args={[R + 0.002, R + 0.002, 0.0042, 32]} />
            </mesh>
          ))}
          <mesh position={[0, 0.024, 0]} material={m.lampDark}>
            <cylinderGeometry args={[R * 0.8, R * 0.8, 0.036, 24]} />
          </mesh>
          {/* corps */}
          <mesh castShadow position={[0, -0.036, 0]} material={m.lamp}>
            <cylinderGeometry args={[R, R, 0.084, 40]} />
          </mesh>
          {/* bague avant */}
          <mesh position={[0, -0.081, 0]} material={m.alu}>
            <cylinderGeometry args={[R + 0.0025, R + 0.0025, 0.008, 40]} />
          </mesh>
          {/* cône anti-éblouissement (noir, ouvert) et lentille au fond */}
          <mesh position={[0, -0.074, 0]} material={m.snoot}>
            <cylinderGeometry args={[R - 0.003, R * 0.55, 0.024, 32, 1, true]} />
          </mesh>
          <mesh position={[0, -0.062, 0]} rotation={[Math.PI / 2, 0, 0]} material={m.led}>
            <circleGeometry args={[R * 0.55, 32]} />
          </mesh>
        </group>
      </group>
    </group>
  )
}

// Rails d'éclairage posés sur le haut des deux murs, projecteurs orientables
function Tracks({ m, spots }: { m: Mats; spots: Spot[] }) {
  const y = H - 0.03
  return (
    <group>
      <Bar from={[LEFT + 0.03, y, BACK]} to={[LEFT + 0.03, y, Z]} size={0.035} mat={m.dark} />
      <Bar from={[LEFT, y, BACK + 0.03]} to={[X, y, BACK + 0.03]} size={0.035} mat={m.dark} />
      {spots.map((s, i) => (
        <TrackSpot key={i} m={m} spot={s} />
      ))}
    </group>
  )
}

// Tube rond entre deux points (piètement de la table)
function Tube({ from, to, r = 0.016, mat }: { from: [number, number, number]; to: [number, number, number]; r?: number; mat: THREE.Material }) {
  const a = new THREE.Vector3(...from)
  const b = new THREE.Vector3(...to)
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize())
  return (
    <mesh castShadow receiveShadow position={a.clone().add(b).multiplyScalar(0.5)} quaternion={q} material={mat}>
      <cylinderGeometry args={[r, r, a.distanceTo(b), 20]} />
    </mesh>
  )
}

// Table de présentation : structure en tubes chromés, plateau lumineux en verre dépoli
// (caisson LED intégré, cadre alu), tablette basse en verre, raccords en boule
const GLASS_LAYER = 1

function Table({ m }: { m: Mats }) {
  const camera = useThree((st) => st.camera)
  useEffect(() => {
    camera.layers.enable(GLASS_LAYER)
  }, [camera])
  const { x, z, w, d, h } = TABLE
  const lx = w / 2 - 0.05
  const lz = d / 2 - 0.05
  const top = h - 0.045 // haut des tubes, sous le caisson
  const low = 0.22 // tablette basse
  const corners: [number, number][] = [
    [-lx, -lz],
    [lx, -lz],
    [lx, lz],
    [-lx, lz],
  ]
  const f = 0.03 // largeur du cadre
  return (
    <group position={[x, 0, z]}>
      {/* caisson du plateau : cadre alu brossé + face lumineuse */}
      <group position={[0, h - 0.022, 0]}>
        {[-1, 1].map((s) => (
          <group key={s}>
            <mesh castShadow receiveShadow position={[0, 0, s * (d / 2 - f / 2)]} material={m.brushed}>
              <boxGeometry args={[w, 0.044, f]} />
            </mesh>
            <mesh castShadow receiveShadow position={[s * (w / 2 - f / 2), 0, 0]} material={m.brushed}>
              <boxGeometry args={[f, 0.044, d - f * 2]} />
            </mesh>
          </group>
        ))}
        {/* face lumineuse, légèrement en retrait */}
        <mesh position={[0, 0.016, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[w - f * 2, d - f * 2]} />
          <meshBasicMaterial map={m.tableGlow} color={[1.35, 1.37, 1.42]} toneMapped={false} />
        </mesh>
        {/* verre posé dessus */}
        <mesh position={[0, 0.024, 0]} material={m.acrylic}>
          <boxGeometry args={[w - f * 2, 0.008, d - f * 2]} />
        </mesh>
        {/* fond du caisson */}
        <mesh position={[0, -0.02, 0]} material={m.dark}>
          <boxGeometry args={[w - f * 2, 0.0042, d - f * 2]} />
        </mesh>
      </group>

      {/* piètement : quatre pieds, cadre haut, cadre bas, croisillon arrière */}
      {corners.map(([cx, cz], i) => {
        const [nx, nz] = corners[(i + 1) % 4]
        return (
          <group key={i}>
            <Tube from={[cx, 0.012, cz]} to={[cx, top, cz]} mat={m.chrome} />
            <Tube from={[cx, top, cz]} to={[nx, top, nz]} mat={m.chrome} />
            <Tube from={[cx, low - 0.02, cz]} to={[nx, low - 0.02, nz]} r={0.012} mat={m.chrome} />
            {/* raccords */}
            {[top, low - 0.02].map((y) => (
              <mesh key={y} castShadow position={[cx, y, cz]} material={m.chrome}>
                <sphereGeometry args={[0.024, 20, 14]} />
              </mesh>
            ))}
            {/* patin */}
            <mesh position={[cx, 0.006, cz]} material={m.dark}>
              <cylinderGeometry args={[0.024, 0.026, 0.012, 20]} />
            </mesh>
          </group>
        )
      })}
      <Tube from={[-lx, low, -lz]} to={[lx, top, -lz]} r={0.008} mat={m.chrome} />
      <Tube from={[lx, low, -lz]} to={[-lx, top, -lz]} r={0.008} mat={m.chrome} />
      {/* tablette basse en verre dépoli : sur un calque à part (vu par la caméra, ignoré par les
          ombres de contact, qui en feraient un carré gris opaque au sol) */}
      <mesh receiveShadow position={[0, low, 0]} material={m.acrylic} onUpdate={(o) => o.layers.set(GLASS_LAYER)}>
        <boxGeometry args={[lx * 2 - 0.02, 0.014, lz * 2 - 0.02]} />
      </mesh>
      {/* filet LED sous le plateau, côté visiteur */}
      <mesh position={[0, h - 0.05, d / 2 - 0.004]} material={m.led}>
        <boxGeometry args={[w - 0.08, 0.0042, 0.004]} />
      </mesh>
    </group>
  )
}

// Socles : alu brossé, dessus en verre dépoli, filet LED au pied
// Socles-vitrines façon musée : colonne blanche mate, cartel vinyle sur la face, cloche en plexi
// aux arêtes visibles, couvercle en verre épais
const KICK = 0.022 // hauteur de la plinthe en retrait sous les socles

function Pedestal({ m, p, bare = false }: { m: Mats; p: (typeof PLINTHS)[number]; bare?: boolean }) {
  const s = p.size
  const [label] = useState(() => pedestalLabel(p.label))
  const e = 0.004 // épaisseur des arêtes du plexi
  const top = p.h + CASE_H
  const edges: [number, number, number, number, number, number][] = [
    ...[-1, 1].flatMap((sx) => [-1, 1].map((sz) => [sx * (s / 2 - e / 2), p.h + CASE_H / 2, sz * (s / 2 - e / 2), e, CASE_H, e] as [number, number, number, number, number, number])),
    ...[-1, 1].map((sz) => [0, p.h + e / 2, sz * (s / 2 - e / 2), s, e, e] as [number, number, number, number, number, number]),
    ...[-1, 1].map((sx) => [sx * (s / 2 - e / 2), p.h + e / 2, 0, e, e, s] as [number, number, number, number, number, number]),
  ]
  return (
    <group position={[p.x, 0, p.z]}>
      {/* colonne, posée sur une plinthe en retrait (filet d'ombre au pied, comme les socles de musée) */}
      <mesh castShadow receiveShadow position={[0, (p.h + KICK) / 2, 0]} material={m.pedestal}>
        <boxGeometry args={[s, p.h - KICK, s]} />
      </mesh>
      <mesh castShadow position={[0, (KICK + 0.004) / 2, 0]} material={m.gasket}>
        <boxGeometry args={[s - 0.024, KICK - 0.004, s - 0.024]} />
      </mesh>
      {/* cartel, sur la face tournée vers la pièce */}
      <mesh position={[s / 2 + 0.0008, p.h - 0.17, -s * 0.08]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[0.2, 0.2 * (360 / 512)]} />
        <meshBasicMaterial map={label} transparent toneMapped={false} color={[0.92, 0.92, 0.92]} />
      </mesh>
      {/* socle nu (le buste y est posé à l'air libre) : ni cloche, ni couvercle */}
      {!bare && (
        <>
          {/* cloche en plexi : parois très transparentes, arêtes plus visibles */}
          <mesh position={[0, p.h + CASE_H / 2, 0]} material={m.plexi}>
            <boxGeometry args={[s - 0.002, CASE_H, s - 0.002]} />
          </mesh>
          {edges.map(([x, y, z, sx, sy, sz], i) => (
            <mesh key={i} position={[x, y, z]} material={m.plexiEdge}>
              <boxGeometry args={[sx, sy, sz]} />
            </mesh>
          ))}
          {/* couvercle en verre épais : dessus transparent, tranche vert d'eau */}
          <mesh position={[0, top + CAP_H / 2, 0]} material={[m.glassEdge, m.glassEdge, m.glassLid, m.glassLid, m.glassEdge, m.glassEdge]}>
            <boxGeometry args={[s + 0.004, CAP_H, s + 0.004]} />
          </mesh>
          {/* la lumière du couvercle sur le plateau */}
          <mesh position={[0, p.h + 0.0015, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[s - 0.01, s - 0.01]} />
            <meshBasicMaterial color={[1.12, 1.12, 1.14]} toneMapped={false} />
          </mesh>
        </>
      )}
    </group>
  )
}

// Buste en marbre (Napoléon, sculpture numérisée), posé sur un socle nu. Le modèle est
// allégé (60 k triangles, Draco) : origine sous la base, face vers +z, 1 m de haut.
const BUST = "/v3/napoleon.glb"

function Bust({ x, y, z, height }: { x: number; y: number; z: number; height: number }) {
  const { scene } = useGLTF(BUST, "/draco/")
  const [model] = useState(() => {
    const marble = new THREE.MeshPhysicalMaterial({ color: "#f1eee8", roughness: 0.38, metalness: 0, sheen: 0.4, sheenColor: new THREE.Color("#fff6ec"), sheenRoughness: 0.6, envMapIntensity: 1.1 })
    const root = scene.clone(true)
    root.traverse((o) => {
      if (o instanceof THREE.Mesh) {
        o.material = marble
        o.castShadow = true
        o.receiveShadow = true
      }
    })
    return root
  })
  // tourné vers la pièce (la caméra regarde depuis +x, +z)
  return <primitive object={model} position={[x, y, z]} rotation={[0, Math.PI / 4, 0]} scale={height} />
}
useGLTF.preload(BUST, "/draco/")

function Plinths({ m }: { m: Mats }) {
  return (
    <group>
      {PLINTHS.map((p, i) => (
        <Pedestal key={p.label} m={m} p={p} bare={i === 1} />
      ))}
    </group>
  )
}

export function IsoRoom({ spots }: { spots: Spot[] }) {
  const [m] = useState(makeMaterials)
  // les trois écrans, chacun allumé / éteint par l'interrupteur de son câble
  const [screens, setScreens] = useState([true, true, true])
  const toggle = (i: number) => () => setScreens((s) => s.map((v, j) => (j === i ? !v : v)))
  return (
    <group>
      <Stage m={m} />
      <BackWall m={m} />
      <GlassWall m={m} />
      <Lightbox m={m} position={[-1.3, 1.95, BACK + 0.16]} size={[0.95, 0.66]} seed={3} tint="#0037ff" mode={2} post={-1.55} on={screens[0]} />
      <Lightbox m={m} position={[-1.15, 0.62, BACK + 0.16]} size={[0.62, 0.66]} seed={11} tint="#ff1a1a" on={screens[1]} />
      {/* écran de droite, abaissé : la vitrine du son est accrochée au-dessus */}
      <Lightbox m={m} position={[1.32, 1.22, BACK + 0.16]} size={[0.64, 0.94]} seed={29} tint="#ff1a1a" mode={3} on={screens[2]} />
      {/* vitrine murale : le son Gradium en forme 3D */}
      <SoundVitrine position={[1.38, 2.07, BACK + 0.008]} />
      <Cable
        m={m}
        points={[[1.72, 1.835, BACK + 0.05], [1.725, 1.2, BACK + 0.06], [1.73, 0.3, BACK + 0.07], [1.74, 0.04, BACK + 0.09], [1.7, 0.0042, BACK + 0.16], [1.6, 0.0042, BACK + 0.2], [1.5, 0.0042, BACK + 0.21]]}
        out={[[1.36, 0.0042, BACK + 0.2], [1.33, 0.0042, BACK + 0.1], [1.33, 0.0042, BACK + 0.012]]}
        socket="wall"
      />
      <FeatureWall m={m} />
      {/* les câbles des écrans, qui tombent jusqu'au sol */}
      <Cable
        m={m}
        points={[[-1.68, 1.63, BACK + 0.13], [-1.69, 1.3, BACK + 0.15], [-1.7, 0.6, BACK + 0.17], [-1.69, 0.12, BACK + 0.2], [-1.66, 0.012, BACK + 0.29], [-1.58, 0.0042, BACK + 0.4], [-1.47, 0.0042, BACK + 0.43]]}
        out={[[-1.3, 0.0042, BACK + 0.44], [-1.24, 0.0042, BACK + 0.3], [-1.25, 0.0042, BACK + 0.012]]}
        socket="wall"
        on={screens[0]}
        onToggle={toggle(0)}
      />
      <Cable
        m={m}
        points={[[-0.95, 0.3, BACK + 0.13], [-0.94, 0.18, BACK + 0.16], [-0.92, 0.04, BACK + 0.22], [-0.88, 0.0042, BACK + 0.32], [-0.8, 0.0042, BACK + 0.38], [-0.7, 0.0042, BACK + 0.36]]}
        out={[[-0.66, 0.0042, BACK + 0.42], [-0.8, 0.0042, BACK + 0.3], [-0.84, 0.0042, BACK + 0.012]]}
        socket="wall"
        on={screens[1]}
        onToggle={toggle(1)}
      />
      <Cable
        m={m}
        points={[[1.18, 0.76, BACK + 0.13], [1.17, 0.62, BACK + 0.15], [1.15, 0.35, BACK + 0.18], [1.13, 0.08, BACK + 0.22], [1.1, 0.0042, BACK + 0.32], [1.02, 0.0042, BACK + 0.42], [0.92, 0.0042, BACK + 0.44]]}
        out={[[0.76, 0.0042, BACK + 0.42], [0.785, 0.0042, BACK + 0.25], [0.785, 0.0042, BACK + 0.012]]}
        socket="wall"
        on={screens[2]}
        onToggle={toggle(2)}
      />
      {/* néons dans les coins : bleuté au fond à gauche, blancs aux deux autres. Câbles le long des murs */}
      <Neon
        m={m}
        x={LEFT + 0.13}
        z={BACK + 0.13}
        color="#4f7bff"
        glow={[0.9, 1.4, 4]}
        walls={["back", "left"]}
        cable={[[LEFT + 0.13, 0.0042, BACK + 0.185], [LEFT + 0.15, 0.0042, BACK + 0.3], [LEFT + 0.125, 0.0042, BACK + 0.43], [LEFT + 0.11, 0.0042, BACK + 0.53]]}
        out={[[LEFT + 0.09, 0.0042, BACK + 0.66], [LEFT + 0.08, 0.0042, BACK + 0.74]]}
        socket="floor"
      />
      <Neon
        m={m}
        x={X - 0.13}
        z={BACK + 0.13}
        color="#f3f6ff"
        glow={[2.4, 2.45, 2.6]}
        walls={["back"]}
        cable={[[X - 0.13, 0.0042, BACK + 0.185], [X - 0.11, 0.0042, BACK + 0.3], [X - 0.135, 0.0042, BACK + 0.43], [X - 0.12, 0.0042, BACK + 0.53]]}
        out={[[X - 0.06, 0.0042, BACK + 0.62], [X - 0.04, 0.0042, BACK + 0.35], [X - 0.04, 0.0042, BACK + 0.012]]}
        socket="wall"
      />
      <Neon
        m={m}
        x={LEFT + 0.13}
        z={Z - 0.13}
        color="#f3f6ff"
        glow={[2.4, 2.45, 2.6]}
        walls={["left"]}
        cable={[[LEFT + 0.13, 0.0042, Z - 0.185], [LEFT + 0.15, 0.0042, Z - 0.3], [LEFT + 0.125, 0.0042, Z - 0.43], [LEFT + 0.11, 0.0042, Z - 0.53]]}
        out={[[LEFT + 0.09, 0.0042, Z - 0.66], [LEFT + 0.08, 0.0042, Z - 0.74]]}
        socket="floor"
      />
      {/* tube LED vertical à droite de la barre */}
      <mesh position={[0.82, 1.65, BACK + 0.025]} material={m.led}>
        <boxGeometry args={[0.022, 1.5, 0.022]} />
      </mesh>
      <WallRail m={m} />
      <Shelf m={m} x={0} y={0.62} w={0.8} />
      <Tracks m={m} spots={spots} />
      <Table m={m} />
      <Plinths m={m} />
      {/* le buste, posé à nu sur le socle du milieu */}
      <Bust x={PLINTHS[1].x} y={PLINTHS[1].h} z={PLINTHS[1].z} height={0.46} />
    </group>
  )
}
