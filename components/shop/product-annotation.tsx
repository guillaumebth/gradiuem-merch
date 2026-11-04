import { Plus } from "lucide-react"
import Image from "next/image"

import { type Product, PRODUCT_LABEL_TOP, PRODUCT_ROW_TOP, PRODUCT_SIZE, u } from "@/lib/shop"
import { cn } from "@/lib/utils"

type ProductAnnotationProps = {
  product: Product
  reached: boolean
  current: boolean
  onSelect: () => void
  onOpen: () => void
}

export function ProductAnnotation({ product, reached, current, onSelect, onOpen }: ProductAnnotationProps) {
  // L'item s'allume quand la gerbe de particules l'atteint, ou tout de suite au survol.
  const lit = reached ? "opacity-100 delay-450 group-hover:delay-0" : "opacity-30"
  const fade = cn("transition-[opacity,background-color] duration-300 group-hover:opacity-100", lit)

  return (
    <div
      className="group absolute"
      style={{ left: u(product.x), top: u(PRODUCT_ROW_TOP), width: u(PRODUCT_SIZE), height: u(PRODUCT_SIZE) }}
    >
      <button
        type="button"
        onClick={onSelect}
        aria-label={`Voir ${product.name}`}
        className="block size-full cursor-pointer rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-black"
      >
        <span
          className={cn(
            "relative block size-full transition-[opacity,scale] duration-300",
            lit,
            "group-hover:opacity-100",
            current && "scale-110"
          )}
        >
          <Image src={product.image} alt={product.name} fill sizes="290px" loading="eager" className="object-cover" />
        </span>
      </button>

      <div
        className="absolute left-1/2 flex -translate-x-1/2 flex-col items-center"
        style={{ top: u(PRODUCT_LABEL_TOP) }}
      >
        <p
          className={cn(
            "text-center text-[calc(var(--u)*12)] font-semibold tracking-[-0.02em] whitespace-nowrap uppercase",
            fade
          )}
        >
          {product.name}
        </p>
        <button
          type="button"
          onClick={onOpen}
          aria-label={`Voir le détail de ${product.name}`}
          className={cn(
            "mt-[calc(var(--u)*7)] flex size-[calc(var(--u)*26)] cursor-pointer items-center justify-center rounded-full bg-shop-chip outline-none hover:bg-shop-chip-hover focus-visible:ring-2 focus-visible:ring-black",
            fade
          )}
        >
          <Plus className="size-[calc(var(--u)*15)] text-black" />
        </button>
      </div>
    </div>
  )
}
