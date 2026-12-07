import Image from "next/image"

import { GaborFigure } from "@/components/store/gabor-figure"
import { ProductCard } from "@/components/store/product-card"
import { RedFigure } from "@/components/store/red-figure"
import { SpiralVideo } from "@/components/store/spiral-video"
import { Splash } from "@/components/store/splash"
import { redFigures } from "@/lib/illustrations"
import { cards, intro } from "@/lib/store"

// --s = 1 px de la maquette.
// Ordinateur : la maquette fait 1728 px de large et suit la largeur de la fenêtre.
// Mobile : la colonne de gauche (545 px + marges) remplit l'écran, la grille passe dessous.
const s = (n: number) => `calc(${n} * var(--s))`

export default function Page() {
  return (
    <main className="min-h-svh bg-store-canvas text-black [--s:calc(100vw/585)] md:[--s:calc(100vw/1728)]">
      <div className="md:flex md:items-start" style={{ paddingInline: s(20) }}>
        {/* Colonne de gauche : logo, vitrine, texte, schéma. Reste en place pendant le défilement. */}
        <section className="relative shrink-0 md:sticky md:top-0" style={{ width: s(545), paddingTop: s(22) }}>
          <h1>
            <Image
              src="/store/logo.svg"
              alt="Gradium"
              width={139}
              height={30.49}
              priority
              unoptimized
              style={{ width: s(139), height: s(30.49) }}
            />
          </h1>

          <Image
            src="/store/vitrine.png"
            alt="Vitrine : le hoodie et la casquette Gradium accrochés au mur"
            width={1024}
            height={580}
            priority
            sizes="(min-width: 768px) 32vw, 93vw"
            className="object-cover"
            style={{ width: s(544.964), height: s(308.164), marginTop: s(31.51) }}
          />

          <div
            className="font-favorit text-justify uppercase leading-[1.2] [&>p+p]:mt-[1lh]"
            style={{ fontSize: s(10), marginTop: s(15.84) }}
          >
            {intro.map((paragraph) => (
              <p key={paragraph.slice(0, 24)}>{paragraph}</p>
            ))}
          </div>

          <div style={{ marginTop: s(34) }}>
            <GaborFigure />
          </div>

          {/* Illustrations rouges (dessin + vidéo) posées librement (elles débordent de la colonne) : ordinateur seulement */}
          <div className="max-md:hidden">
            {redFigures.map((figure) => (
              <RedFigure key={figure.id} figure={figure} originX={20} originY={0} />
            ))}
            <SpiralVideo originX={20} originY={0} />
          </div>
        </section>

        {/* Grille des produits */}
        <section
          aria-label="Produits"
          className="grid grid-cols-2 max-md:mt-[calc(40*var(--s))] md:ml-[calc(375*var(--s))] md:mt-[calc(81*var(--s))] md:w-[calc(748*var(--s))]"
          style={{ gap: s(16), paddingBottom: s(40) }}
        >
          {cards.map((card, i) => (
            <ProductCard key={`${card.product.id}-${i}`} card={card} />
          ))}
        </section>
      </div>

      <Splash />
    </main>
  )
}
