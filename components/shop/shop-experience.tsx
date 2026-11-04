"use client"

import Image from "next/image"
import { useEffect, useRef, useState } from "react"

import { PlayerButton } from "@/components/shop/player-button"
import { ProductAnnotation } from "@/components/shop/product-annotation"
import { ProductDialog } from "@/components/shop/product-dialog"
import { Waveform } from "@/components/shop/waveform"
import { DURATION, formatTime, type Product, productProgress, PRODUCTS, u } from "@/lib/shop"
import { cn } from "@/lib/utils"

const SEEK_MARGIN = 0.01
const DISCOVER = { label: "Discover the collection", width: 208 }
const LISTEN_AGAIN = { label: "Listen again", width: 140 }

export function ShopExperience() {
  const audioRef = useRef<HTMLAudioElement>(null)
  const [time, setTime] = useState(0)
  const [playing, setPlaying] = useState(false)
  // Tant que l'écoute n'a pas commencé, toute la collection reste allumée.
  const [started, setStarted] = useState(false)
  const [muted, setMuted] = useState(false)
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null)
  const [dialogOpen, setDialogOpen] = useState(false)

  const finished = time >= DURATION
  const progress = time / DURATION
  const callToAction = !started ? DISCOVER : finished ? LISTEN_AGAIN : null
  // Le texte reste en place pendant que la pilule se rétracte.
  const pill = finished ? LISTEN_AGAIN : DISCOVER
  const currentProduct = PRODUCTS.findLast((product) => progress >= productProgress(product))

  useEffect(() => {
    if (!playing) return

    let frame = requestAnimationFrame(function tick() {
      if (audioRef.current) setTime(audioRef.current.currentTime)
      frame = requestAnimationFrame(tick)
    })

    return () => cancelAnimationFrame(frame)
  }, [playing])

  function seek(nextTime: number) {
    if (audioRef.current) audioRef.current.currentTime = nextTime
    setTime(nextTime)
    setStarted(true)
  }

  function play() {
    setStarted(true)
    audioRef.current?.play().catch(() => setPlaying(false))
  }

  function togglePlay() {
    if (playing) {
      audioRef.current?.pause()
      return
    }
    if (finished) seek(0)
    play()
  }

  function selectProduct(product: Product) {
    if (playing) seek(productProgress(product) * DURATION + SEEK_MARGIN)
    openProduct(product)
  }

  function openProduct(product: Product) {
    setSelectedProduct(product)
    setDialogOpen(true)
  }

  return (
    <main className="relative h-svh overflow-hidden bg-shop-canvas font-sans text-black">
      <audio
        ref={audioRef}
        src="/audio/shop.mp3"
        preload="auto"
        muted={muted}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => {
          setPlaying(false)
          setTime(DURATION)
        }}
      />

      <header
        className="absolute inset-x-0 flex items-center justify-center"
        style={{ top: u(47), height: u(30) }}
      >
        <h1>
          <Image
            src="/shop/logo.svg"
            alt="Gradium:Shop"
            width={926}
            height={152}
            priority
            className="h-auto w-[calc(var(--u)*130)]"
          />
        </h1>
      </header>

      <div className="absolute top-1/2 left-1/2 h-[calc(var(--u)*1024)] w-[calc(var(--u)*1440)] -translate-x-1/2 -translate-y-1/2">
        <Waveform time={time} playing={playing} finished={finished} onSeek={seek} />
        {PRODUCTS.map((product) => (
          <ProductAnnotation
            key={product.id}
            product={product}
            reached={!started || progress >= productProgress(product)}
            current={playing && currentProduct?.id === product.id}
            onSelect={() => selectProduct(product)}
            onOpen={() => openProduct(product)}
          />
        ))}
      </div>

      <p
        aria-hidden
        className={cn(
          "pointer-events-none absolute left-1/2 -translate-x-1/2 text-[calc(var(--u)*14)] leading-none font-semibold tracking-[-0.02em] whitespace-nowrap text-black tabular-nums transition-opacity duration-500 select-none",
          started ? "opacity-100" : "opacity-0"
        )}
        style={{ bottom: u(96) }}
      >
        {formatTime(time)}
      </p>

      <PlayerButton
        playing={playing}
        pillVisible={callToAction !== null}
        label={pill.label}
        labelWidth={pill.width}
        onToggle={togglePlay}
      />

      <button
        type="button"
        onClick={() => setMuted(!muted)}
        aria-pressed={muted}
        className="absolute cursor-pointer text-[calc(var(--u)*12)] font-bold tracking-[-0.02em] uppercase outline-none transition-colors hover:text-shop-button-hover focus-visible:underline"
        style={{ bottom: u(26), right: u(44) }}
      >
        Sound: {muted ? "Off" : "On"}
      </button>

      <div
        aria-hidden
        className="pointer-events-none fixed inset-0 z-50 flex animate-[shop-splash_1s_ease_forwards] items-center justify-center bg-shop-canvas"
        style={{ gap: u(3) }}
      >
        <Image
          src="/shop/logo.svg"
          alt=""
          width={926}
          height={152}
          priority
          className="h-auto w-[calc(var(--u)*86.45)]"
        />
        <span className="text-[calc(var(--u)*14)] font-bold tracking-[-0.05em] whitespace-nowrap">/Welcome to the store</span>
      </div>

      <ProductDialog
        product={selectedProduct}
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        onAdd={() => setDialogOpen(false)}
      />
    </main>
  )
}
