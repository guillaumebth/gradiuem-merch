// Home V2 : le showroom en 3D. Ici on place les pièces sur le mur de vitrine.
// Unités en mètres : le sol est à y = 0, la caméra regarde vers -z.
// Mêmes mesures que blender/build_showroom.py (mur, barres, patère, tablette).

import { products, type StoreProduct } from "@/lib/store"

export type ShowroomPiece = {
  product: StoreProduct
  texture: string // image allégée, fond transparent, recadrée sur la pièce
  aspect: number // largeur / hauteur de l'image
  width: number // largeur de la pièce (m)
  position: [number, number, number] // centre de l'image
  rotation?: [number, number, number]
  hanger?: boolean // accrochée sur un cintre, sur une barre murale
  model?: string // vêtement en vrai 3D (GLB, blender/sew_garment.py), origine = axe de la barre
  hangerHalf?: number // demi-largeur des épaules du cintre (m) ; doit égaler --hanger du script Blender
}

// Le panneau en métal brossé : un seul emplacement pour l'instant (le tee)
export const WALL = { z: -2.55, barY: 2.02, barZ: -2.39 }
// Le cintre et le tee sont présentés en grand sur le mur (barre agrandie d'autant dans build_showroom.py)
export const DISPLAY_SCALE = 1.35
export const BAYS = [0]

export const pieces: ShowroomPiece[] = [
  {
    // Tee CLO3D retombé sur le cintre dans Blender (blender/clo_garment.py) : de barre - 0,035 à barre - 0,85 (avant agrandissement)
    product: products.tee,
    texture: "/v2/tee.webp",
    model: "/v2/tee.glb",
    aspect: 0.68 / 0.82,
    width: 0.68 * DISPLAY_SCALE,
    position: [BAYS[0], WALL.barY - 0.445 * DISPLAY_SCALE, WALL.barZ],
    hanger: true,
    hangerHalf: 0.19, // avant agrandissement
  },
]

// Caméra : position d'arrivée, point regardé, et point de départ de l'entrée en scène
export const CAMERA_HOME = { position: [0, 1.55, 0.7] as const, target: [0, 1.42, -2.55] as const }
export const CAMERA_START = [0, 2.6, 11] as const

// Bleu Gradium
export const GRADIUM_BLUE = "#0037ff"
