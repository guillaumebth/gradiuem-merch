import Image from "next/image"

import { cn } from "@/lib/utils"
import type { FigureFont, RedFigure as RedFigureData } from "@/lib/illustrations"

const s = (n: number) => `calc(${n} * var(--s))`

const fontClass: Record<FigureFont, string> = {
  lining: "font-favorit-lining",
  "favorit-italic": "font-favorit italic",
  plex: "font-plex-mono",
  "plex-medium": "font-plex-mono font-medium",
  garamond: "font-garamond italic",
}

// Une illustration posée librement sur la page, à sa place exacte dans la maquette.
// originX / originY : coin haut-gauche du bloc qui la contient, dans le repère de la maquette.
export function RedFigure({ figure, originX, originY }: { figure: RedFigureData; originX: number; originY: number }) {
  return (
    <figure
      className="pointer-events-none absolute whitespace-nowrap text-[red]"
      style={{
        left: s(figure.x - originX),
        top: s(figure.y - originY),
        width: s(figure.width),
        height: s(figure.height),
      }}
    >
      <Image src={figure.src} alt={figure.alt} fill unoptimized className="object-contain" />
      {figure.texts.map((t, i) => (
        <p
          key={i}
          className={cn("absolute", fontClass[t.font], t.center && "-translate-x-1/2 text-center")}
          style={{
            left: s(t.x - figure.x),
            top: s(t.y - figure.y),
            fontSize: s(t.size),
            lineHeight: t.leading ? s(t.leading) : "normal",
            color: t.color,
          }}
        >
          {t.text}
        </p>
      ))}
    </figure>
  )
}
