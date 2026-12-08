// Home V3 : le showroom en vue isométrique (caméra orthographique, vue de trois quarts du dessus).
// Unités en mètres, sol de l'estrade à y = 0. Pour l'instant seul le tee est exposé :
// la table et les socles attendent les autres articles.

import { products, type StoreProduct } from "@/lib/store"

// L'estrade (le pop-up store) : de -X à +X et de -Z à +Z, murs au fond (z = -Z) et à gauche (x = -X)
export const STAGE = { x: 2.1, z: 1.7, wall: 2.75, thick: 0.03 }

// Avancée du mur du fond derrière le portant : un volume de 14 cm qui met la pièce en avant,
// en saillie par rapport aux écrans
export const FEATURE = { x0: -0.75, x1: 0.75, depth: 0.14, h: 2.45 }

// Barre murale chromée fixée sur l'avancée, à 22 cm de sa face
export const RACK = { x0: -0.5, x1: 0.5, z: -STAGE.z + STAGE.thick + FEATURE.depth + 0.22, barY: 1.78 }

// Table lumineuse, socles (vides pour l'instant) et vitrine du son au premier plan
export const TABLE = { x: 1.25, z: -0.5, w: 0.95, d: 0.95, h: 0.76 } // plateau carré
// Socles-vitrines façon musée (à gauche) : colonne blanche mate, cloche en plexi, couvercle blanc.
// h = hauteur de la colonne (= plateau d'exposition), vides pour l'instant
export const PLINTHS = [
  { x: -1.4, z: -0.6, size: 0.4, h: 0.86, label: "01" },
  { x: -1.4, z: 0.05, size: 0.4, h: 0.86, label: "02" },
  { x: -1.4, z: 0.7, size: 0.4, h: 0.86, label: "03" },
]
export const CASE_H = 0.44 // hauteur de la cloche en plexi
export const CAP_H = 0.06 // couvercle

export type IsoItem = {
  product: StoreProduct
  model: string // GLB : origine sur l'axe de la barre (blender/clo_garment.py)
  position: [number, number, number] // axe de la barre, au crochet
  scale: number
  hangerHalf: number // demi-largeur des épaules du cintre, avant agrandissement
  center: [number, number, number] // milieu de la pièce, pour cadrer la caméra au clic
  photos: { src: string; alt: string }[]
}

const TEE_SCALE = 1 // taille réelle, comme la table et les socles

export const items: IsoItem[] = [
  {
    product: products.tee,
    model: "/v2/tee.glb",
    position: [0, RACK.barY, RACK.z],
    scale: TEE_SCALE,
    hangerHalf: 0.19,
    center: [0, RACK.barY - 0.45 * TEE_SCALE, RACK.z],
    photos: [
      { src: "/v3/photos/tee-front.webp", alt: "GR-TEE, devant" },
      { src: "/v3/photos/tee-back.webp", alt: "GR-TEE, dos" },
    ],
  },
]

export const SIZES = ["S", "M", "L", "XL"]
