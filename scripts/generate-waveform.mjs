// Recalcule l'énergie du son, qui dessine les fils et les fait réagir. À relancer quand le son change :
// node scripts/generate-waveform.mjs public/audio/shop.mp3
import { execFileSync } from "node:child_process"
import { writeFileSync } from "node:fs"

const RATE = 20
const SAMPLE_RATE = 8000

const file = process.argv[2] ?? "public/audio/shop.mp3"
const pcm = execFileSync(
  "ffmpeg",
  ["-loglevel", "error", "-i", file, "-f", "f32le", "-ac", "1", "-ar", String(SAMPLE_RATE), "pipe:1"],
  { maxBuffer: 1024 * 1024 * 200 }
)
const samples = new Float32Array(pcm.buffer, pcm.byteOffset, Math.floor(pcm.length / 4))

const window = SAMPLE_RATE / RATE
const levels = Array.from({ length: Math.floor(samples.length / window) }, (_, index) => {
  let sum = 0
  for (let i = index * window; i < (index + 1) * window; i++) sum += samples[i] ** 2
  return Math.sqrt(sum / window)
})

const max = Math.max(...levels)
const energy = levels.map((level) => Number((level / max).toFixed(2)))
const duration = Number((samples.length / SAMPLE_RATE).toFixed(2))

writeFileSync("lib/waveform.json", JSON.stringify({ duration, rate: RATE, energy }) + "\n")
console.log(`lib/waveform.json : ${energy.length} valeurs, ${duration} s`)
