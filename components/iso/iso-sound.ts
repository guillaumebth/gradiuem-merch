// Le son Gradium de la première version (public/audio/shop.mp3), joué en boucle dans le showroom.
// Un analyseur Web Audio mesure le volume en direct : la wave 3D de la vitrine s'en sert pour réagir.
// Le navigateur n'autorise le son qu'après un clic : on le crée donc au premier « Sound: On ».

let audio: HTMLAudioElement | null = null
let ctx: AudioContext | null = null
let analyser: AnalyserNode | null = null
let samples: Uint8Array<ArrayBuffer> | null = null
let level = 0

export function playSound() {
  if (!audio) {
    audio = new Audio("/audio/shop.mp3")
    audio.loop = true
    ctx = new AudioContext()
    analyser = ctx.createAnalyser()
    analyser.fftSize = 1024
    samples = new Uint8Array(analyser.fftSize)
    ctx.createMediaElementSource(audio).connect(analyser)
    analyser.connect(ctx.destination)
  }
  void ctx?.resume()
  return audio.play()
}

export function pauseSound() {
  audio?.pause()
}

/** Position de lecture en secondes, ou null si le son ne joue pas. */
export function soundTime() {
  return audio && !audio.paused ? audio.currentTime : null
}

/** Volume instantané lissé, entre 0 et ~1. */
export function soundLevel() {
  if (!analyser || !samples || !audio || audio.paused) {
    level *= 0.92
    return level
  }
  analyser.getByteTimeDomainData(samples)
  let sum = 0
  for (const s of samples) {
    const v = (s - 128) / 128
    sum += v * v
  }
  const rms = Math.min(1, Math.sqrt(sum / samples.length) * 3)
  // attaque rapide, retombée douce : la wave « respire » avec le son
  level = rms > level ? level + (rms - level) * 0.5 : level + (rms - level) * 0.08
  return level
}
