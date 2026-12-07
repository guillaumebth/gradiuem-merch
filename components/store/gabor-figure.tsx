import Image from "next/image"

// Le schéma du grain de Gabor : les traits viennent d'un seul SVG (assemblé depuis Figma),
// les annotations sont du vrai texte posé par-dessus.
// Repère : le coin haut-gauche du SVG = point (18, 586) de la maquette, taille 324 × 292.

const s = (n: number) => `calc(${n} * var(--s))`
const at = (x: number, y: number) => ({ left: s(x - 18), top: s(y - 586) })

const ticks = [
  { label: "20", x: 49.35 },
  { label: "40", x: 98.9 },
  { label: "60", x: 148.44 },
  { label: "80", x: 197.99 },
  { label: "100", x: 246.23 },
]

export function GaborFigure() {
  return (
    <figure
      className="relative whitespace-nowrap text-store-ink"
      style={{ width: s(324), height: s(292), marginLeft: s(-2) }}
    >
      <Image src="/store/gabor.svg" alt="Schéma du grain de Gabor" fill unoptimized className="object-contain" />

      {/* Équations, centrées sur leur point */}
      <p
        className="absolute -translate-x-1/2 font-favorit-lining whitespace-pre"
        style={{ ...at(207.71, 588), fontSize: s(7.619), lineHeight: s(10.323) }}
      >
        {"g(t)  =  A · exp[ −(t − t₀)² / 2σ² ] · cos 2π f₀ t"}
      </p>
      <p
        className="absolute -translate-x-1/2 font-favorit-lining whitespace-pre"
        style={{ ...at(165.6, 864.1), fontSize: s(7.619), lineHeight: s(10.323) }}
      >
        {"Δt · Δf  ≥  1 / 4π"}
      </p>

      {/* Graduations de l'axe du temps */}
      {ticks.map((t) => (
        <p
          key={t.label}
          className="absolute font-plex-mono leading-normal text-store-ink/90"
          style={{ ...at(t.x, 834.51), fontSize: s(4.238) }}
        >
          {t.label}
        </p>
      ))}

      {/* Annotations en italique */}
      <p className="absolute font-garamond italic leading-normal text-store-ink/90" style={{ ...at(259.93, 833.53), fontSize: s(5.216) }}>
        t (ms)
      </p>
      <p className="absolute font-garamond italic leading-normal" style={{ ...at(115.68, 842.99), fontSize: s(5.542) }}>
        t₀ = 50 ms
      </p>
      <p className="absolute font-garamond italic leading-normal" style={{ ...at(325.95, 656.06), fontSize: s(6.52) }}>
        Re
      </p>
      <p className="absolute font-garamond italic leading-normal" style={{ ...at(290.33, 776.74), fontSize: s(6.52) }}>
        Im
      </p>
    </figure>
  )
}
