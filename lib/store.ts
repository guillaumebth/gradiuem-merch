// Données de la page boutique (maquette Figma « gradium-intern », frame MacBook Pro 16" - 1).
// Toutes les mesures sont en pixels de la maquette : le code les met à l'échelle.

export type StoreProduct = {
  id: string
  name: string
  price: string
  image: {
    src: string
    alt: string
    // Cadre de l'image à l'intérieur de la carte (carte = 366 × 368)
    left: number
    top: number
    width: number
    height: number
  }
  // Logo posé par-dessus la photo (le sac), en mode « color dodge »
  overlay?: { src: string; left: number; top: number; width: number; height: number }
}

export const products = {
  hoodie: {
    id: "hoodie",
    name: "GR-Hoodie",
    price: "$130",
    image: { src: "/store/hoodie.png", alt: "Hoodie Gradium gris clair", left: 0, top: 8, width: 365, height: 304 },
  },
  tee: {
    id: "tee",
    name: "GR-TEE",
    price: "$80",
    image: { src: "/store/tee.png", alt: "T-shirt Gradium blanc", left: 21, top: -53.16, width: 325, height: 433.32 },
  },
  cap: {
    id: "cap",
    name: "Cap",
    price: "$50",
    image: { src: "/store/cap.png", alt: "Casquette Gradium noire", left: 70, top: 84, width: 228, height: 170 },
  },
  bag: {
    id: "bag",
    name: "GR-Bag",
    price: "$80",
    image: { src: "/store/bag.png", alt: "Sac à dos Gradium noir", left: 89, top: 42, width: 187, height: 253.564 },
    overlay: { src: "/store/logo-bag.svg", left: 128.77, top: 236.33, width: 95.615, height: 20.872 },
  },
  jacket: {
    id: "jacket",
    name: "GR-Jacket",
    price: "$150",
    image: { src: "/store/jacket.png", alt: "Veste Gradium noire, G bleu dans le dos", left: 50, top: 42, width: 266.6, height: 255 },
  },
  sleeve: {
    id: "sleeve",
    name: "GR-Sleeve",
    price: "$90",
    image: { src: "/store/sleeve.png", alt: "Housse d'ordinateur Gradium en cuir noir", left: 97.5, top: 42, width: 170.9, height: 255 },
  },
} satisfies Record<string, StoreProduct>

export type StoreCard = {
  product: StoreProduct
  background: "black" | "white" | "grey"
  // Le t-shirt est recadré dans une fenêtre plus petite que sa photo
  clip?: { left: number; top: number; width: number; height: number }
}

// L'ordre de la grille, de gauche à droite puis de haut en bas
export const cards: StoreCard[] = [
  { product: products.hoodie, background: "black" },
  { product: products.tee, background: "black", clip: { left: 21, top: 32, width: 325, height: 270 } },
  { product: products.cap, background: "white" },
  { product: products.bag, background: "grey" },
  { product: products.jacket, background: "grey" },
  { product: products.sleeve, background: "white" },
]

export const intro = [
  "Les pièces de base, t-shirt et sweat, sont en blanc et gris clair, comme le papier d'une planche technique.",
  "La veste et les accessoires (casquette, sac, porte-clés, housse d'ordinateur) sont en noir. Portés ensemble, ils ressortent nettement sur les hauts clairs : chaque accessoire devient un point d'accent.",
  "Les illustrations reprennent le langage des planches scientifiques : schémas filaires, constructions géométriques, équations et annotations. Elles montrent ce qui se trouve derrière Gradium, c'est-à-dire des modèles mathématiques du son, comme le grain de Gabor ou le principe d'incertitude temps-fréquence. Le trait est fin et précis, sans décor, comme dans un carnet de laboratoire : la rigueur de la recherche devient un motif à porter.",
]
