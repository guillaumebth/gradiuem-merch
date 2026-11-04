"use client"

import { Pause } from "lucide-react"
import Image from "next/image"
import { useState } from "react"

import { SHOP_BUTTON_LABEL, u } from "@/lib/shop"
import { cn } from "@/lib/utils"

const ROUND_SIZE = 54
const GAP = 7
const EASE = "cubic-bezier(0.65, 0, 0.35, 1)"
const FOCUS_RING = "rounded-full outline-none focus-visible:ring-2 focus-visible:ring-black focus-visible:ring-offset-2"
const SHAPE = "absolute inset-y-0 rounded-full bg-black"

type PlayerButtonProps = {
  playing: boolean
  /** La pilule est visible tant qu'il y a une invitation à cliquer. */
  pillVisible: boolean
  label: string
  labelWidth: number
  onToggle: () => void
}

export function PlayerButton({ playing, pillVisible, label, labelWidth, onToggle }: PlayerButtonProps) {
  const [merging, setMerging] = useState(false)

  return (
    <div
      className="group/player absolute left-1/2 h-[calc(var(--u)*54)] -translate-x-1/2 motion-reduce:transition-none"
      style={{
        bottom: u(30),
        width: u(pillVisible ? ROUND_SIZE + GAP + labelWidth : ROUND_SIZE),
        transition: `width 450ms ${EASE}`,
      }}
    >
      {/* L'effet de fusion : flou + contraste, qui fait se coller les formes proches. */}
      <svg aria-hidden className="absolute size-0">
        <defs>
          <filter id="shop-merge" x="-20%" y="-50%" width="140%" height="200%" colorInterpolationFilters="sRGB">
            <feGaussianBlur in="SourceGraphic" stdDeviation="5" />
            <feColorMatrix values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 20 -9" />
          </filter>
        </defs>
      </svg>

      <div
        aria-hidden
        className="absolute inset-0 [filter:drop-shadow(0_1px_1.5px_rgb(0_0_0/0.1))_drop-shadow(0_6px_3px_rgb(0_0_0/0.09))_drop-shadow(0_13px_4px_rgb(0_0_0/0.05))]"
      >
        <div className="absolute inset-0" style={{ filter: merging ? "url(#shop-merge)" : undefined }}>
          <span
            className={cn(SHAPE, "group-has-[[data-part=pill]:hover]/player:bg-shop-button-hover motion-reduce:transition-none")}
            style={{
              left: u(pillVisible ? ROUND_SIZE + GAP : 0),
              width: u(pillVisible ? labelWidth : ROUND_SIZE),
              transition: pillVisible
                ? `width 450ms ${EASE}, left 225ms ${EASE} 225ms, background-color 150ms`
                : `left 225ms ${EASE}, width 450ms ${EASE}, background-color 150ms`,
            }}
            onTransitionRun={(event) => {
              if (event.propertyName === "width") setMerging(true)
            }}
            onTransitionEnd={(event) => {
              if (event.propertyName === "width") setMerging(false)
            }}
            onTransitionCancel={(event) => {
              if (event.propertyName === "width") setMerging(false)
            }}
          />
          <span
            className={cn(
              SHAPE,
              "left-0 w-[calc(var(--u)*54)] transition-[background-color,scale] duration-200 group-has-[[data-part=round]:hover]/player:bg-shop-button-hover",
              merging && "scale-[1.08]"
            )}
          />
        </div>
      </div>

      <button
        type="button"
        data-part="round"
        onClick={onToggle}
        aria-label={playing ? "Mettre en pause" : "Lancer le son"}
        className={cn(FOCUS_RING, "absolute inset-y-0 left-0 flex w-[calc(var(--u)*54)] cursor-pointer items-center justify-center")}
      >
        {playing ? (
          <Pause className="size-[calc(var(--u)*17)] fill-white stroke-white" />
        ) : (
          <Image
            src="/shop/play.svg"
            alt=""
            width={15}
            height={13}
            className="ml-[calc(var(--u)*2)] h-[calc(var(--u)*12.75)] w-[calc(var(--u)*14.72)] rotate-90"
          />
        )}
      </button>

      <button
        type="button"
        data-part="pill"
        onClick={onToggle}
        inert={!pillVisible}
        className={cn(FOCUS_RING, SHOP_BUTTON_LABEL, "absolute inset-y-0 cursor-pointer")}
        style={{ left: u(ROUND_SIZE + GAP), width: u(labelWidth) }}
      >
        <span className={cn("transition-opacity", pillVisible ? "opacity-100 delay-200 duration-200" : "opacity-0 duration-100")}>
          {label}
        </span>
      </button>
    </div>
  )
}
