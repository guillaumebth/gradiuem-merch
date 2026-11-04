"use client"

import Image from "next/image"
import { Dialog as DialogPrimitive } from "radix-ui"
import { useState } from "react"

import { Dialog, DialogDescription, DialogOverlay, DialogPortal, DialogTitle } from "@/components/ui/dialog"
import { type Product, PRODUCT_DESCRIPTION, SHOP_BUTTON, SHOP_BUTTON_LABEL, u } from "@/lib/shop"
import { cn } from "@/lib/utils"

const PANEL_WIDTH = 621
const PANEL_HEIGHT = 711
const PANEL_BOTTOM = 40
const IMAGE_SIZE = 320
const FOOTER_TOP = 612
const CONTROL_HEIGHT = 35

type ProductDialogProps = {
  product: Product | null
  open: boolean
  onOpenChange: (open: boolean) => void
  onAdd: () => void
}

export function ProductDialog({ product, open, onOpenChange, onAdd }: ProductDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogPortal>
        <DialogOverlay className="bg-shop-canvas/50 duration-200 supports-backdrop-filter:backdrop-blur-sm" />
        <DialogPrimitive.Content
          className="fixed left-1/2 z-50 -translate-x-1/2 rounded-[calc(var(--u)*20)] bg-white/60 font-sans text-black outline-none backdrop-blur-xl duration-200 data-closed:animate-out data-closed:fade-out-0 data-closed:slide-out-to-bottom-4 data-open:animate-in data-open:fade-in-0 data-open:slide-in-from-bottom-4"
          style={{ bottom: u(PANEL_BOTTOM), width: u(PANEL_WIDTH), height: u(PANEL_HEIGHT) }}
        >
          {product && <ProductDetails key={product.id} product={product} onAdd={onAdd} />}
        </DialogPrimitive.Content>
      </DialogPortal>
    </Dialog>
  )
}

function ProductDetails({ product, onAdd }: { product: Product; onAdd: () => void }) {
  const [size, setSize] = useState(product.sizes?.[0])
  const sizePill = "flex items-center justify-center rounded-full text-[calc(var(--u)*12)] font-bold tracking-[-0.02em] uppercase outline-none focus-visible:ring-2 focus-visible:ring-black focus-visible:ring-offset-2"

  return (
    <>
      <div
        className="absolute left-1/2 -translate-x-1/2"
        style={{ top: u(30), width: u(IMAGE_SIZE), height: u(IMAGE_SIZE) }}
      >
        <Image src={product.image} alt={product.name} fill sizes="640px" className="object-cover" />
      </div>

      <DialogTitle
        className="absolute text-[calc(var(--u)*12)] leading-normal font-semibold tracking-[-0.02em] uppercase"
        style={{ left: u(50), top: u(402) }}
      >
        {product.name}
      </DialogTitle>

      <p
        className="absolute text-[calc(var(--u)*16)] font-semibold tracking-[-0.02em] uppercase"
        style={{ left: u(50), top: u(423) }}
      >
        {product.price}
      </p>

      <DialogDescription
        className="absolute text-[calc(var(--u)*10)] leading-normal font-medium tracking-[-0.02em] whitespace-pre-line text-black uppercase"
        style={{ left: u(50), top: u(464), width: u(496) }}
      >
        {PRODUCT_DESCRIPTION}
      </DialogDescription>

      <div className="absolute inset-x-0 h-px bg-shop-line" style={{ top: u(FOOTER_TOP) }} />

      {product.sizes && (
        <div role="group" aria-label="Taille" className="absolute flex" style={{ left: u(42), top: u(644), gap: u(10) }}>
          {product.sizes.map((option) => (
            <button
              key={option}
              type="button"
              aria-pressed={option === size}
              onClick={() => setSize(option)}
              className={cn(sizePill, "cursor-pointer", "transition-colors", option === size ? "bg-black text-white hover:bg-shop-button-hover" : "bg-shop-option text-black hover:bg-shop-option-hover")}
              style={{ height: u(CONTROL_HEIGHT), paddingInline: u(24) }}
            >
              {option}
            </button>
          ))}
        </div>
      )}

      <button
        type="button"
        onClick={onAdd}
        className={cn(SHOP_BUTTON, SHOP_BUTTON_LABEL, "absolute")}
        style={{ right: u(40), bottom: u(22), width: u(142) }}
      >
        Add to cart
      </button>
    </>
  )
}
