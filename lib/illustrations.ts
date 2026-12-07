// Les illustrations rouges de la maquette : un SVG pour les traits + les annotations en vrai texte.
// Positions en pixels de la maquette (repère de la page 1728 × 1117).

export type FigureFont = "lining" | "favorit-italic" | "plex" | "plex-medium" | "garamond"

export type FigureText = {
  text: string
  x: number
  y: number
  size: number
  font: FigureFont
  color?: string // rouge plein par défaut
  leading?: number
  center?: boolean // x = centre du texte
}

export type RedFigure = {
  id: string
  src: string
  alt: string
  x: number
  y: number
  width: number
  height: number
  texts: FigureText[]
}

// Les modes d'une corde vibrante : chaque harmonique porte une lettre de GRADIUM
const hx = 457
const hy = 99
const harmonicLetters = [
  { l: "G", n: 1, x: 22.25, y: 160.64 },
  { l: "R", n: 2, x: 133.33, y: 160.64 },
  { l: "A", n: 3, x: 170.36, y: 176.68 },
  { l: "D", n: 4, x: 188.87, y: 192.73 },
  { l: "I", n: 5, x: 199.98, y: 208.77 },
  { l: "U", n: 6, x: 207.38, y: 224.81 },
  { l: "M", n: 7, x: 212.67, y: 240.86 },
]

export const harmonics: RedFigure = {
  id: "harmonics",
  src: "/store/harmonics.svg",
  alt: "Les harmoniques d'une corde vibrante, une lettre de GRADIUM par mode",
  x: hx,
  y: hy,
  width: 279,
  height: 279,
  texts: [
    { text: "yₙ(x, t) = Aₙ sin(nπx / L) · cos(2π fₙ t)", x: hx + 135.3, y: hy + 19.12, size: 5.2, font: "lining", leading: 7.046, center: true },
    { text: "fₙ = n · f₀", x: hx + 135.22, y: hy + 27.1, size: 5.2, font: "lining", leading: 7.046, center: true },
    ...harmonicLetters.flatMap((h) => [
      { text: h.l, x: hx + h.x, y: hy + h.y, size: 4.69, font: "plex-medium" as const, color: "#fff" },
      { text: `${h.n} · f₀`, x: hx + h.x + 8.08, y: hy + h.y + 1.24, size: 3.703, font: "garamond" as const },
    ]),
    { text: "0", x: hx + 18.97, y: hy + 119.67, size: 3.703, font: "garamond" },
    { text: "L", x: hx + 249.03, y: hy + 119.17, size: 4.196, font: "garamond" },
    { text: "x", x: hx + 265.32, y: hy + 124.11, size: 4.196, font: "garamond" },
    { text: "n = 1", x: hx + 131.29, y: hy + 46.11, size: 3.703, font: "garamond" },
  ],
}

export const redFigures = [harmonics]
