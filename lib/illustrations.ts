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

const red80 = "rgb(255 0 0 / 0.8)"
const red90 = "rgb(255 0 0 / 0.9)"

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

// Le G dessiné sur la spirale de la cochlée (rectangle d'or)
const corner = (text: string, x: number, y: number): FigureText => ({ text, x, y, size: 6.231, font: "favorit-italic" })

export const spiral: RedFigure = {
  id: "spiral",
  src: "/store/spiral.svg",
  alt: "Le G de Gradium tracé sur la spirale de la cochlée",
  x: 553,
  y: 632,
  width: 269,
  height: 415,
  texts: [
    { text: "360°/φ³", x: 748.79, y: 731.26, size: 5.861, font: "garamond" },
    corner("A", 580.76, 638.67),
    corner("B", 813.34, 638.67),
    corner("C", 813.34, 1007.91),
    corner("D", 580.76, 1007.91),
    corner("E", 580.15, 865.71),
    corner("F", 813.34, 865.71),
    corner("O", 691.2, 749.73),
    corner("P", 651.62, 899.36),
    corner("G", 727.9, 775.32),
    corner("R", 641.28, 702.89),
    corner("1", 697.06, 1022.1),
    { text: "1", x: 558.86, y: 754.3, size: 6.91, font: "favorit-italic" },
    { text: "1/φ", x: 553, y: 933.98, size: 6.91, font: "favorit-italic" },
    { text: "r = 0.8 R", x: 661.58, y: 732.27, size: 5.182, font: "favorit-italic" },
    { text: "φ = 1.6180339…", x: 777.52, y: 632, size: 5.244, font: "favorit-italic", color: "rgb(255 0 0 / 0.7)" },
    { text: "20 kHz · base", x: 630.13, y: 656.32, size: 4.01, font: "plex", color: red90 },
    { text: "4 kHz", x: 773.26, y: 971.57, size: 4.01, font: "plex", color: red90 },
    { text: "1 kHz", x: 616.55, y: 987, size: 4.01, font: "plex", color: red90 },
    { text: "250 Hz", x: 606.69, y: 890.75, size: 4.01, font: "plex", color: red90 },
    { text: "80 Hz", x: 665.91, y: 883.35, size: 4.01, font: "plex", color: red90 },
    { text: "20 Hz · apex", x: 675.78, y: 936.41, size: 4.01, font: "plex", color: red90 },
    { text: "Fig. 1. The G, drawn on the spiral of the cochlea.", x: 694.94, y: 1032.98, size: 5.244, font: "lining", color: red80 },
    {
      text: "High frequencies at the base, low at the apex: the ear unrolls a voice along a logarithmic spiral.",
      x: 585.47,
      y: 1039.41,
      size: 5.244,
      font: "lining",
      color: red80,
    },
  ],
}

export const redFigures = [harmonics, spiral]
