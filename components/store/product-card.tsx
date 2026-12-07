import Image from "next/image"

import { cn } from "@/lib/utils"
import type { StoreCard } from "@/lib/store"

// Dans la carte, 1 px de la maquette = 1/366 de la largeur de la carte.
// La carte se met donc à l'échelle toute seule, quelle que soit sa taille.
const c = (n: number) => `calc(${n} * var(--c))`

const box = (b: { left: number; top: number; width: number; height: number }) => ({
  left: c(b.left),
  top: c(b.top),
  width: c(b.width),
  height: c(b.height),
})

export function ProductCard({ card }: { card: StoreCard }) {
  const { product, background, clip } = card
  const { image, overlay } = product

  // Avec un recadrage, l'image se place par rapport à la fenêtre et non plus à la carte
  const imageBox = clip ? { ...image, left: image.left - clip.left, top: image.top - clip.top } : image

  const picture = (
    <Image
      src={image.src}
      alt={image.alt}
      width={Math.round(image.width * 3)}
      height={Math.round(image.height * 3)}
      sizes="(min-width: 768px) 32vw, 70vw"
      className="pointer-events-none absolute max-w-none object-cover"
      style={box(imageBox)}
    />
  )

  return (
    <article className="@container">
      <div
        className={cn(
          "relative aspect-[366/368] w-full overflow-hidden [--c:calc(100cqw/366)]",
          background === "black" && "bg-black",
          background === "white" && "bg-white",
          background === "grey" && "bg-store-card-grey",
        )}
      >
        {clip ? (
          <div className="absolute overflow-hidden" style={box(clip)}>
            {picture}
          </div>
        ) : (
          picture
        )}

        {overlay && (
          // eslint-disable-next-line @next/next/no-img-element -- SVG vectoriel, pas besoin d'optimisation
          <img
            src={overlay.src}
            alt=""
            aria-hidden
            className="pointer-events-none absolute mix-blend-color-dodge"
            style={box(overlay)}
          />
        )}

        {/* Étiquette nom + prix, collée dans le coin bas-droit.
            Sa couleur se détache du fond : gris foncé sur noir, gris clair sur blanc, blanc sur gris. */}
        <p
          className={cn(
            "absolute right-0 bottom-0 flex items-center justify-between font-favorit uppercase leading-none whitespace-nowrap",
            background === "black" && "bg-store-tag-dark text-white",
            background === "white" && "bg-store-tag-light text-black",
            background === "grey" && "bg-white text-black",
          )}
          style={{ width: c(153), height: c(30), paddingInline: c(8), fontSize: c(12) }}
        >
          <span>{product.name}</span>
          <span>{product.price}</span>
        </p>
      </div>
    </article>
  )
}
