"use client"

import { useEffect, useRef } from "react"

import {
  DURATION,
  ENERGY,
  ENERGY_RATE,
  PRODUCT_ROW_TOP,
  PRODUCT_SIZE,
  productProgress,
  PRODUCTS,
  SILK,
  SPLASH_HOLD,
  u,
  WAVE,
} from "@/lib/shop"
import { silkY } from "@/lib/silk"

const TIER_OPACITY = [0.35, 0.65, 1]
const PLAYED_COLOR = "#000"
/** Les fils s'effacent vers l'extérieur : du centre aux bords. */
const THREAD_OPACITY = [0.85, 0.5, 0.22]
const THREAD_WIDTH = 0.7
const THREAD_STEP = 4
const PLAYHEAD_REACH = 0.03
const KICK = 22
const MOTION_EASE = 0.06

const INTRO_STAGGER = 400
const INTRO_DURATION = 800

const BURST_SIZE = 110
const BURST_DURATION = 650
const BURST_STAGGER = 250
const BURST_SOURCE_REACH = 0.025
const BURST_TRIGGER_WINDOW = 0.01
const BURST_TARGET_WIDTH = 90
const BURST_WOBBLE = 18

/** La toile déborde sur les côtés et en haut : rien n'est jamais coupé. */
const SIDE_MARGIN = 60
const TOP_MARGIN = 90

/** La toile descend jusqu'aux items pour que les gerbes puissent les atteindre. */
const CANVAS_HEIGHT = PRODUCT_ROW_TOP + PRODUCT_SIZE - WAVE.top

type Spark = {
  x: number
  y: number
  targetX: number
  targetY: number
  radius: number
  delay: number
  wobble: number
}

type Burst = { start: number; sparks: Spark[] }

type SilkFieldProps = {
  time: number
  playing: boolean
}

export function SilkField({ time, playing }: SilkFieldProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const playback = useRef({ time, playing })

  useEffect(() => {
    playback.current = { time, playing }
  }, [time, playing])

  useEffect(() => {
    const canvas = canvasRef.current
    const context = canvas?.getContext("2d")
    if (!canvas || !context) return

    const idleColor = getComputedStyle(canvas).color
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)")
    let width = 0
    let height = 0

    const observer = new ResizeObserver(() => {
      const box = canvas.getBoundingClientRect()
      const density = window.devicePixelRatio
      width = box.width
      height = box.height
      canvas.width = width * density
      canvas.height = height * density
      context.setTransform(density, 0, 0, density, 0, 0)
    })
    observer.observe(canvas)

    const triggers = PRODUCTS.map((product) => ({ at: productProgress(product), armed: true }))
    let bursts: Burst[] = []

    function spawnBurst(at: number, clock: number, now: number) {
      const sparks = Array.from({ length: BURST_SIZE }, () => {
        const x = at + (Math.random() - 0.5) * 2 * BURST_SOURCE_REACH
        return {
          x,
          y: silkY(SILK, x, (Math.random() - 0.5) * 2, clock),
          targetX: at + ((Math.random() - 0.5) * BURST_TARGET_WIDTH) / WAVE.width,
          targetY: PRODUCT_ROW_TOP - WAVE.top + (0.15 + Math.random() * 0.7) * PRODUCT_SIZE,
          radius: 0.7 + Math.random() * 0.8,
          delay: Math.random() * BURST_STAGGER,
          wobble: (Math.random() - 0.5) * 2 * BURST_WOBBLE,
        }
      })
      bursts.push({ start: now, sparks })
    }

    let introStart: number | null = null
    let lastFrame = 0
    // Le spectre ne vit que pendant le son : à l'arrêt, cette horloge est figée.
    let clock = 0
    let motion = 0

    let frame = requestAnimationFrame(function draw(now) {
      introStart ??= now + SPLASH_HOLD
      const elapsed = (now - lastFrame) / 1000
      lastFrame = now

      const { time, playing } = playback.current
      const animated = !calm.matches
      const progress = time / DURATION
      const energy = ENERGY[Math.floor(time * ENERGY_RATE)] ?? 0
      const scale = width / (WAVE.width + SIDE_MARGIN * 2)
      const margin = SIDE_MARGIN * scale
      const topMargin = TOP_MARGIN * scale
      const fieldWidth = WAVE.width * scale
      const fieldHeight = WAVE.height * scale
      const playheadX = margin + progress * fieldWidth

      motion += ((animated && playing ? 1 : 0) - motion) * MOTION_EASE
      clock += elapsed * motion

      const introElapsed = now - introStart
      const introRunning = animated && introElapsed < INTRO_STAGGER + INTRO_DURATION
      const opening = introRunning ? 1 - (1 - Math.min(1, Math.max(0, introElapsed) / (INTRO_STAGGER + INTRO_DURATION))) ** 3 : 1

      /** Le fil s'agite autour de la tête de lecture, seulement pendant le son. */
      const kickAt = (x: number, phase: number) => {
        const distance = (x - progress) / PLAYHEAD_REACH
        const influence = Math.exp(-distance * distance) * motion
        return { influence, offset: influence * (0.25 + energy) * KICK * scale * Math.sin(now * 0.007 + phase) }
      }

      for (const trigger of triggers) {
        if (progress < trigger.at) {
          trigger.armed = true
        } else if (trigger.armed) {
          trigger.armed = false
          if (animated && progress - trigger.at < BURST_TRIGGER_WINDOW) spawnBurst(trigger.at, clock, now)
        }
      }

      const threads = THREAD_OPACITY.map(() => new Path2D())
      const steps = Math.ceil(fieldWidth / (THREAD_STEP * scale))
      SILK.layers.forEach((layer, thread) => {
        const path = threads[Math.min(THREAD_OPACITY.length - 1, Math.floor(Math.abs(layer) * THREAD_OPACITY.length))]
        for (let step = 0; step <= steps; step++) {
          const x = step / steps
          const px = margin + x * fieldWidth
          const py = topMargin + silkY(SILK, x, layer * opening, clock) * fieldHeight + kickAt(x, thread * 0.7 + x * 12).offset
          if (step === 0) path.moveTo(px, py)
          else path.lineTo(px, py)
        }
      })

      const played = TIER_OPACITY.map(() => new Path2D())
      const idle = TIER_OPACITY.map(() => new Path2D())

      for (const particle of SILK.particles) {
        const along = (particle.x + particle.speed * clock) % 1
        const edge = Math.min(1, Math.min(along, 1 - along) / 0.06)
        const { influence, offset } = kickAt(along, particle.phase)

        let x = margin + along * fieldWidth
        let y = topMargin + silkY(SILK, along, particle.layer, clock) * fieldHeight + offset

        if (introRunning) {
          const delay = (particle.phase / (Math.PI * 2)) * INTRO_STAGGER
          const intro = Math.min(1, Math.max(0, (introElapsed - delay) / INTRO_DURATION))
          const assembled = 1 - (1 - intro) ** 3
          const startX = margin + particle.scatterX * fieldWidth
          const startY = topMargin + particle.scatterY * fieldHeight
          x = startX + (x - startX) * assembled
          y = startY + (y - startY) * assembled
        }

        const radius = particle.radius * scale * edge * (1 + influence * energy * 1.2)
        const path = (along <= progress ? played : idle)[particle.tier]
        path.moveTo(x + radius, y)
        path.arc(x, y, radius, 0, Math.PI * 2)
      }

      bursts = bursts.filter((burst) => now - burst.start < BURST_DURATION + BURST_STAGGER)
      for (const burst of bursts) {
        for (const spark of burst.sparks) {
          const t = (now - burst.start - spark.delay) / BURST_DURATION
          if (t < 0 || t >= 1) continue
          const eased = t * t * (3 - 2 * t)
          const startX = margin + spark.x * fieldWidth
          const startY = topMargin + spark.y * fieldHeight
          const x = startX + (margin + spark.targetX * fieldWidth - startX) * eased + Math.sin(t * Math.PI) * spark.wobble * scale
          const y = startY + (topMargin + spark.targetY * scale - startY) * eased * eased
          const radius = spark.radius * scale * (1.2 - 0.7 * t)
          const path = played[played.length - 1]
          path.moveTo(x + radius, y)
          path.arc(x, y, radius, 0, Math.PI * 2)
        }
      }

      context.clearRect(0, 0, width, height)

      context.lineWidth = THREAD_WIDTH * scale
      for (const [color, left, right] of [
        [PLAYED_COLOR, 0, playheadX],
        [idleColor, playheadX, width],
      ] as const) {
        context.save()
        context.beginPath()
        context.rect(left, 0, right - left, height)
        context.clip()
        context.strokeStyle = color
        threads.forEach((path, group) => {
          context.globalAlpha = THREAD_OPACITY[group] * opening
          context.stroke(path)
        })
        context.restore()
      }

      TIER_OPACITY.forEach((opacity, tier) => {
        context.globalAlpha = opacity
        context.fillStyle = idleColor
        context.fill(idle[tier])
        context.fillStyle = PLAYED_COLOR
        context.fill(played[tier])
      })

      frame = requestAnimationFrame(draw)
    })

    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
    }
  }, [])

  return (
    <canvas
      ref={canvasRef}
      aria-hidden
      className="pointer-events-none absolute text-shop-idle"
      style={{
        top: u(-TOP_MARGIN),
        left: u(-SIDE_MARGIN),
        width: u(WAVE.width + SIDE_MARGIN * 2),
        height: u(CANVAS_HEIGHT + TOP_MARGIN),
      }}
    />
  )
}
