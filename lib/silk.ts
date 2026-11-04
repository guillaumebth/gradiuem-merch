// Le spectre en fils de soie : des fils qui s'ouvrent selon le volume réel du son,
// et des particules qui glissent le long de ces fils. Il se redessine tout seul quand le son change.

export type SilkParticle = {
  /** Position de départ dans le spectre, de 0 à 1. */
  x: number
  /** Place dans l'épaisseur du spectre : 0 = sur l'axe, -1 et 1 = sur les fils extérieurs. */
  layer: number
  /** Rayon en px de la maquette. */
  radius: number
  /** Niveau d'opacité : 0 = très léger, 2 = plein. */
  tier: 0 | 1 | 2
  /** Vitesse de glissement le long du fil, en largeur de spectre par seconde. */
  speed: number
  /** Décalage propre à chaque particule, pour qu'elles ne bougent pas ensemble. */
  phase: number
  /** Point de départ, de 0 à 1, quand le spectre se forme à l'arrivée sur la page. */
  scatterX: number
  scatterY: number
}

export type Silk = {
  envelope: number[]
  layers: number[]
  particles: SilkParticle[]
}

const THREAD_COUNT = 26
const PARTICLE_COUNT = 3600
const LOOSE_PARTICLES = 0.1
const ENVELOPE_SIZE = 400
const SMOOTHING = 2
const HEIGHT_BOOST = 1.7
const MIN_HEIGHT = 0.06
const MAX_AMPLITUDE = 0.44
const AXIS_BEND = 0.05
const RIPPLE = 0.015
const WEAVE = 0.12
/** Chaque fil suit le son avec un léger décalage : ils ne dessinent pas un contour commun. */
const THREAD_SHIFT = 0.018
const SHARPNESS = 1.1
const SHIMMER = 0.3

function createRandom(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0
    let value = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296
  }
}

function createEnvelope(energy: number[]) {
  return Array.from({ length: ENVELOPE_SIZE }, (_, index) => {
    const u = index / (ENVELOPE_SIZE - 1)
    const center = Math.round(u * (energy.length - 1))
    const window = energy.slice(Math.max(0, center - SMOOTHING), center + SMOOTHING + 1)
    const level = Math.min(1, (window.reduce((sum, value) => sum + value, 0) / window.length) * HEIGHT_BOOST)
    return (MIN_HEIGHT + (1 - MIN_HEIGHT) * level) * Math.sin(u * Math.PI) ** 1.1
  })
}

export function createSilk(energy: number[]): Silk {
  const random = createRandom(11)
  const between = (min: number, max: number) => min + random() * (max - min)
  const layers = Array.from({ length: THREAD_COUNT }, (_, index) => (index / (THREAD_COUNT - 1)) * 2 - 1)

  const particles = Array.from({ length: PARTICLE_COUNT }, (): SilkParticle => {
    const thread = layers[Math.floor(random() * layers.length)]
    const loose = random() < LOOSE_PARTICLES
    return {
      x: random(),
      layer: loose ? thread * between(1, 1.35) : thread + between(-0.012, 0.012),
      radius: loose ? between(0.4, 0.8) : between(0.6, 1.5),
      tier: loose ? 0 : random() < 0.75 ? 2 : 1,
      speed: between(0.004, 0.014),
      phase: random() * Math.PI * 2,
      scatterX: random(),
      scatterY: random(),
    }
  })

  return { envelope: createEnvelope(energy), layers, particles }
}

/** Hauteur (de 0 à 1) d'un fil à une position donnée. */
export function silkY(silk: Silk, x: number, layer: number, clock: number) {
  const shifted = Math.min(1, Math.max(0, x + layer * THREAD_SHIFT))
  const position = shifted * (silk.envelope.length - 1)
  const before = silk.envelope[Math.floor(position)]
  const after = silk.envelope[Math.ceil(position)]
  const level = before + (after - before) * (position - Math.floor(position))
  const shimmer = 1 + Math.sin(x * 70 + layer * 17) * SHIMMER
  const height = level ** (1 + Math.abs(layer) * SHARPNESS) * shimmer
  const axis = 0.5 + Math.sin(x * Math.PI * 2.4 + 0.6) * AXIS_BEND
  const woven = layer + Math.sin(x * 6 + layer * 9 + clock * 0.4) * WEAVE
  const ripple = Math.sin(x * 14 + clock * 1.2 + layer * 5) * RIPPLE * Math.sin(x * Math.PI)
  return axis + woven * height * MAX_AMPLITUDE + ripple
}
