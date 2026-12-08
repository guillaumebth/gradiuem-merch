"use client"

// La fiche produit qui s'ouvre au clic, en « liquid glass » sombre : verre fumé flouté, coins très arrondis,
// liseré de lumière en haut. Les vraies photos (devant / dos), nom, prix, tailles.

import { XIcon } from "lucide-react"
import Image from "next/image"
import { useState } from "react"

import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog"
import { SIZES, type IsoItem } from "@/lib/iso"

// Verre fumé : fond noir translucide + flou + saturation, liseré clair et reflet intérieur
export const GLASS_DARK =
  "bg-black/55 backdrop-blur-2xl backdrop-saturate-150 ring-1 ring-white/15 shadow-[inset_0_1px_0_rgb(255_255_255/0.22),inset_0_-1px_0_rgb(255_255_255/0.05),0_30px_80px_rgb(0_0_0/0.35)]"

export function ProductSheet({ open, item, onClose }: { open: boolean; item: IsoItem | null; onClose: () => void }) {
  // on garde le dernier article affiché pendant l'animation de fermeture (sinon la fenêtre se vide
  // d'un coup et c'est un cadre vide qui disparaît)
  const [shown, setShown] = useState(item)
  if (item && item !== shown) setShown(item)
  return (
    <Dialog open={open && !!shown} onOpenChange={(o) => !o && onClose()}>
      <DialogContent
        showCloseButton={false}
        className={`max-w-[min(920px,calc(100vw-2rem))] gap-0 overflow-hidden rounded-[32px] p-2 text-white sm:max-w-[min(920px,calc(100vw-2rem))] ${GLASS_DARK}`}
      >
        {/* key : la galerie repart de la première photo à chaque ouverture */}
        {shown && <Sheet key={shown.product.id} item={shown} />}
      </DialogContent>
    </Dialog>
  )
}

function Sheet({ item }: { item: IsoItem }) {
  const [photo, setPhoto] = useState(0)
  const [size, setSize] = useState("M")
  return (
    <div className="grid gap-2 md:grid-cols-[1.35fr_1fr]">
      <div className="flex flex-col overflow-hidden rounded-[26px] bg-white/[0.06] ring-1 ring-white/10">
        <div className="relative aspect-square w-full">
          <Image
            src={item.photos[photo].src}
            alt={item.photos[photo].alt}
            fill
            sizes="(max-width: 768px) 100vw, 540px"
            className="object-contain p-6"
            priority
          />
        </div>
        <div className="flex gap-2 p-3">
          {item.photos.map((p, i) => (
            <button
              key={p.src}
              type="button"
              onClick={() => setPhoto(i)}
              className={`relative size-16 cursor-pointer overflow-hidden rounded-2xl bg-white/10 outline-none transition ${
                i === photo ? "bg-white/15" : "opacity-50 hover:opacity-100"
              }`}
              aria-label={p.alt}
            >
              <Image src={p.src} alt="" fill sizes="64px" className="object-contain p-1" />
            </button>
          ))}
        </div>
      </div>
      <div className="relative flex flex-col gap-6 p-5 md:p-6">
        <DialogClose
          className="absolute top-3 right-3 flex size-9 cursor-pointer items-center justify-center rounded-full bg-white/10 ring-1 ring-white/15 transition-colors hover:bg-white/20"
          aria-label="Close"
        >
          <XIcon className="size-4" />
        </DialogClose>
        <div className="flex flex-col gap-2 pr-10">
          <DialogTitle className="font-favorit text-[22px] leading-none font-normal uppercase">{item.product.name}</DialogTitle>
          <p className="font-favorit text-[22px] leading-none text-white/70">{item.product.price}</p>
        </div>
        <DialogDescription className="sr-only">Fiche produit {item.product.name}</DialogDescription>
        <div className="flex flex-col gap-2">
          <p className="font-plex-mono text-[10px] text-white/50 uppercase">Size</p>
          <div className="flex gap-1.5">
            {SIZES.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setSize(s)}
                className={`h-9 min-w-11 cursor-pointer rounded-full px-3 font-favorit text-[12px] uppercase ring-1 transition-colors ${
                  s === size ? "bg-white text-black ring-white" : "bg-white/[0.07] text-white ring-white/15 hover:bg-white/15"
                }`}
              >
                {s}
              </button>
            ))}
          </div>
        </div>
        <button
          type="button"
          className="mt-auto h-12 cursor-pointer rounded-full bg-white font-favorit text-[12px] text-black uppercase shadow-[inset_0_-2px_6px_rgb(0_0_0/0.12)] transition-colors hover:bg-white/85"
        >
          Add to cart — {item.product.price}
        </button>
      </div>
    </div>
  )
}
