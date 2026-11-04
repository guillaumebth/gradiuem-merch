"use client"

import { Pause } from "lucide-react"
import Image from "next/image"

import { SHOP_BUTTON, u } from "@/lib/shop"
import { cn } from "@/lib/utils"

const PLAY_WIDTH = 160
const GAP = 3
const HINT_TOP = 48

type PlayerButtonProps = {
  playing: boolean
  /** Le texte sous le bouton disparaît pendant l'écoute. */
  hintVisible: boolean
  hint: string
  onToggle: () => void
}

export function PlayerButton({ playing, hintVisible, hint, onToggle }: PlayerButtonProps) {
  return (
    <div className="absolute left-1/2 flex -translate-x-1/2" style={{ bottom: u(56), gap: u(GAP) }}>
      <div className="relative">
        <button
          type="button"
          onClick={onToggle}
          aria-label={playing ? "Mettre en pause" : hint}
          className={cn(SHOP_BUTTON, "flex items-center justify-center")}
          style={{ width: u(PLAY_WIDTH) }}
        >
          {playing ? (
            <Pause className="size-[calc(var(--u)*14)] fill-white stroke-white" />
          ) : (
            <Image
              src="/shop/play.svg"
              alt=""
              width={14}
              height={13}
              className="h-[calc(var(--u)*10.5)] w-[calc(var(--u)*11.5)] rotate-90"
            />
          )}
        </button>

        <p
          aria-hidden
          className={cn(
            "pointer-events-none absolute left-1/2 -translate-x-1/2 bg-linear-to-b from-shop-hint-from from-30% to-shop-hint-to to-80% bg-clip-text text-[calc(var(--u)*12)] font-semibold tracking-[-0.02em] whitespace-nowrap text-transparent transition-opacity duration-300 [text-shadow:0_0.2px_0.2px_rgb(0_0_0/0.25)]",
            hintVisible ? "opacity-100" : "opacity-0"
          )}
          style={{ top: u(HINT_TOP) }}
        >
          {hint}
        </p>
      </div>

      <button
        type="button"
        aria-label="Voir le panier"
        className={cn(SHOP_BUTTON, "flex w-[calc(var(--u)*44)] items-center justify-center")}
      >
        <Image src="/shop/cart.svg" alt="" width={24} height={24} className="size-[calc(var(--u)*16)]" />
      </button>
    </div>
  )
}
