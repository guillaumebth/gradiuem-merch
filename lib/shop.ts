import { createSilk } from "@/lib/silk"
import waveform from "@/lib/waveform.json"

export const DURATION = waveform.duration
export const ENERGY = waveform.energy
export const ENERGY_RATE = waveform.rate
export const SILK = createSilk(ENERGY)

/** Convertit une mesure de la maquette (px) en taille à l'échelle de la fenêtre. */
export const u = (px: number) => `calc(var(--u) * ${px})`

/** Durée de la phrase d'accueil avant que le spectre ne se forme (ms), voir shop-splash dans globals.css. */
export const SPLASH_HOLD = 750

/** Le bouton noir du store : Discover the collection, play, Add to cart. */
export const SHOP_BUTTON =
  "h-[calc(var(--u)*44)] cursor-pointer rounded-full bg-black transition-colors hover:bg-shop-button-hover shadow-[inset_0_4px_4px_rgb(255_255_255/0.2),0_24px_10px_rgb(0_0_0/0.01),0_13px_8px_rgb(0_0_0/0.05),0_6px_6px_rgb(0_0_0/0.09),0_1px_3px_rgb(0_0_0/0.1)] outline-none focus-visible:ring-2 focus-visible:ring-black focus-visible:ring-offset-2"
export const SHOP_BUTTON_LABEL = "text-[calc(var(--u)*15)] font-semibold tracking-[-0.02em] whitespace-nowrap text-white"

/** Coordonnées du spectre dans la maquette. */
export const WAVE = { left: 120, top: 191, width: 1200, height: 347, centerY: 368 }

export type Product = {
  id: string
  name: string
  image: string
  /** Position horizontale de l'image dans la maquette (px). */
  x: number
  price: string
  description: string
  sizes: string[]
}

const IMAGE_SIZE = 145

export const PRODUCT_SIZE = IMAGE_SIZE

/** Tous les items sont alignés sur la même ligne (px de la maquette). */
export const PRODUCT_ROW_TOP = 565
export const PRODUCT_LABEL_TOP = 154

const CLOTHING_SIZES = ["S", "M", "L"]
const ONE_SIZE = ["One size"]

export const PRODUCTS: Product[] = [
  { id: "polo", name: "GR-POLO", image: "/shop/polo.png", x: 156, price: "€89", description: "A rugby polo for people who never stop talking. Black body, white collar, and a chest band that says the name out loud.\nBuilt for long calls, loud rooms, and zero awkward silences.", sizes: CLOTHING_SIZES },
  { id: "longsleeve", name: "GR-LONGSLEEVE", image: "/shop/longsleeve.png", x: 396, price: "€59", description: "Two layers, one voice. A white tee over black sleeves, with Gradium running down the arm.\nLow latency. Long sleeves.", sizes: CLOTHING_SIZES },
  { id: "keychain", name: "GR-KEYCHAIN", image: "/shop/keychain.png", x: 659, price: "€15", sizes: ONE_SIZE, description: "Your keys, now with a voice. The Gradium wordmark, ready to go everywhere you do.\nIt won't talk back. Yet." },
  { id: "cap", name: "GR-CAP", image: "/shop/cap.png", x: 937, price: "€35", sizes: ONE_SIZE, description: "A clean white cap with the wordmark up front. Nothing to add, nothing to repeat.\nSay it once. Wear it every day." },
  { id: "hoodie", name: "GR-HOODIE", image: "/shop/hoodie.png", x: 1184, price: "€99", description: "Big on comfort, quiet on branding. A black hoodie with a small logo on the pocket.\nMade for late-night builds and first-take voices.", sizes: CLOTHING_SIZES },
]

/** Moment du son (de 0 à 1) où la tête de lecture atteint le centre d'un élément. */
export const progressAt = (centerX: number) => (centerX - WAVE.left) / WAVE.width

export const productProgress = (product: Product) => progressAt(product.x + IMAGE_SIZE / 2)

/** Les pastilles qui écrivent GRADIUM au fil du son (centre en px). */
export const LETTERS = [
  { letter: "G", x: 200, y: 327 },
  { letter: "R", x: 263, y: 388 },
  { letter: "A", x: 294, y: 356 },
  { letter: "D", x: 518, y: 398 },
  { letter: "I", x: 755, y: 332 },
  { letter: "U", x: 989, y: 392 },
  { letter: "M", x: 1269, y: 346 },
]

export function formatTime(seconds: number) {
  const minutes = Math.floor(seconds / 60)
  const wholeSeconds = Math.floor(seconds % 60)
  const hundredths = Math.floor((seconds % 1) * 100)
  const pad = (value: number) => String(value).padStart(2, "0")
  return `${pad(minutes)}:${pad(wholeSeconds)},${pad(hundredths)}`
}
