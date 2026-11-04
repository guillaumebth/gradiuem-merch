"use client"

import type { KeyboardEvent, PointerEvent } from "react"

import { SilkField } from "@/components/shop/silk-field"
import { DURATION, formatTime, LETTERS, progressAt, u, WAVE } from "@/lib/shop"
import { cn } from "@/lib/utils"

const KEYBOARD_STEP = 2
const FINAL_LETTER_GAP = 32

type WaveformProps = {
  time: number
  playing: boolean
  finished: boolean
  onSeek: (time: number) => void
}

export function Waveform({ time, playing, finished, onSeek }: WaveformProps) {
  const progress = time / DURATION

  function seekFromPointer(event: PointerEvent<HTMLDivElement>) {
    const box = event.currentTarget.getBoundingClientRect()
    const ratio = Math.min(1, Math.max(0, (event.clientX - box.left) / box.width))
    onSeek(ratio * DURATION)
  }

  function handlePointerDown(event: PointerEvent<HTMLDivElement>) {
    event.currentTarget.setPointerCapture(event.pointerId)
    seekFromPointer(event)
  }

  function handlePointerMove(event: PointerEvent<HTMLDivElement>) {
    if (event.currentTarget.hasPointerCapture(event.pointerId)) seekFromPointer(event)
  }

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === "ArrowRight") onSeek(Math.min(DURATION, time + KEYBOARD_STEP))
    if (event.key === "ArrowLeft") onSeek(Math.max(0, time - KEYBOARD_STEP))
  }

  return (
    <div
      role="slider"
      tabIndex={0}
      aria-label="Position dans le son"
      aria-valuemin={0}
      aria-valuemax={DURATION}
      aria-valuenow={Math.round(time)}
      aria-valuetext={formatTime(time)}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onKeyDown={handleKeyDown}
      className="absolute cursor-ew-resize touch-none outline-none select-none"
      style={{ left: u(WAVE.left), top: u(WAVE.top), width: u(WAVE.width), height: u(WAVE.height) }}
    >
      <SilkField time={time} playing={playing} />

      {LETTERS.map(({ letter, x, y }, index) => {
        const visible = finished || progress >= progressAt(x)
        const finalX = WAVE.left + WAVE.width / 2 + (index - (LETTERS.length - 1) / 2) * FINAL_LETTER_GAP
        return (
          <span
            key={letter}
            aria-hidden
            className={cn(
              "absolute z-10 flex size-[calc(var(--u)*24)] -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-black text-[calc(var(--u)*13.29)] font-semibold tracking-[-0.02em] text-white [transition:left_800ms_cubic-bezier(0.22,1,0.36,1),top_800ms_cubic-bezier(0.22,1,0.36,1),scale_500ms_cubic-bezier(0.34,1.56,0.64,1)]",
              visible ? "scale-100" : "scale-0"
            )}
            style={{
              left: u((finished ? finalX : x) - WAVE.left),
              top: u((finished ? WAVE.centerY : y) - WAVE.top),
            }}
          >
            {letter}
          </span>
        )
      })}

      <div
        className="pointer-events-none absolute z-20 w-[calc(var(--u)*4)] -translate-x-1/2"
        style={{
          left: `${progress * 100}%`,
          top: u(6),
          bottom: 0,
          backgroundImage: `radial-gradient(circle, #000 ${u(1.3)}, transparent ${u(1.6)})`,
          backgroundSize: `100% ${u(6.2)}`,
        }}
      >
        <span className="absolute -top-[calc(var(--u)*6)] left-1/2 size-[calc(var(--u)*10.64)] -translate-x-1/2 rounded-full bg-black" />
      </div>
    </div>
  )
}
