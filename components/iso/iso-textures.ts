// Textures dessinées à la volée (canvas), pour ne rien télécharger de plus :
// - dégradé doux pour le rétroéclairage des cloisons en verre dépoli.

import * as THREE from "three"

function canvas(w: number, h: number) {
  const c = document.createElement("canvas")
  c.width = w
  c.height = h
  const ctx = c.getContext("2d")
  if (!ctx) throw new Error("canvas 2d indisponible")
  return { c, ctx }
}

export function backlight() {
  const { c, ctx } = canvas(256, 512)
  const g = ctx.createLinearGradient(0, 0, 0, 512)
  g.addColorStop(0, "#ffffff")
  g.addColorStop(0.6, "#eef1f5")
  g.addColorStop(1, "#d8dde4")
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 256, 512)
  ctx.filter = "blur(24px)"
  ctx.fillStyle = "rgba(170,178,190,0.45)"
  ctx.fillRect(150, 60, 60, 420)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

// Face lumineuse du plateau de table : blanc, plus clair au centre, fines lignes de LED visibles à travers le verre
export function tableGlow() {
  const { c, ctx } = canvas(512, 256)
  const g = ctx.createRadialGradient(256, 128, 10, 256, 128, 300)
  g.addColorStop(0, "#ffffff")
  g.addColorStop(1, "#e3e8ee")
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 512, 256)
  ctx.filter = "blur(6px)"
  ctx.fillStyle = "rgba(255,255,255,0.9)"
  for (let i = 1; i < 6; i++) ctx.fillRect(20, (256 / 6) * i - 3, 472, 6)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

// Tôle perforée : motif de trous ronds en quinconce (un trou au centre, un dans les coins),
// en masque alpha (blanc = métal, noir = trou), à répéter sur la tôle.
export function perforated() {
  const S = 128
  const { c, ctx } = canvas(S, S)
  ctx.fillStyle = "#ffffff"
  ctx.fillRect(0, 0, S, S)
  ctx.fillStyle = "#000000"
  const r = S * 0.2
  for (const [x, y] of [[S / 2, S / 2], [0, 0], [S, 0], [0, S], [S, S]]) {
    ctx.beginPath()
    ctx.arc(x, y, r, 0, Math.PI * 2)
    ctx.fill()
  }
  const t = new THREE.CanvasTexture(c)
  t.wrapS = THREE.RepeatWrapping
  t.wrapT = THREE.RepeatWrapping
  t.anisotropy = 8
  return t
}

// Cartel vinyle collé sur la colonne d'un socle-vitrine (texte noir, sur fond transparent)
export function pedestalLabel(n: string) {
  const W = 512
  const H = 360
  const { c, ctx } = canvas(W, H)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  const draw = () => {
    ctx.clearRect(0, 0, W, H)
    ctx.fillStyle = "#111111"
    const font = (px: number) => `${px}px "Favorit Store", "Helvetica Neue", Arial, sans-serif`
    ctx.font = font(56)
    ctx.fillText(`GR-ARCHIVE ${n}`, 0, 72, W - 4)
    ctx.fillRect(0, 108, 300, 5)
    ctx.font = font(30)
    ctx.fillText("GRADIUM LAB COLLECTION", 0, 170, W - 4)
    ctx.fillText("SOUND, MADE WEARABLE.", 0, 210)
    ctx.font = font(26)
    ctx.fillStyle = "#555555"
    ctx.fillText("COMING SOON", 0, 300)
    t.needsUpdate = true
  }
  draw()
  // la police du site peut arriver après : on redessine dès qu'elle est prête
  void document.fonts?.load('56px "Favorit Store"').then(draw)
  return t
}

// Alu brossé : fines stries dans le sens de la longueur, en carte de rugosité (gris moyen = rugosité
// du matériau, stries plus claires = plus mat). Les reflets se cassent le long du profilé au lieu
// d'être un aplat.
export function brushed() {
  const W = 512
  const Hh = 64
  const { c, ctx } = canvas(W, Hh)
  ctx.fillStyle = "#b4b4b4"
  ctx.fillRect(0, 0, W, Hh)
  let seed = 7
  const rnd = () => {
    seed = (seed * 16807) % 2147483647
    return seed / 2147483647
  }
  for (let i = 0; i < 900; i++) {
    const y = rnd() * Hh
    const v = Math.round(150 + rnd() * 90)
    ctx.fillStyle = `rgba(${v},${v},${v},${0.25 + rnd() * 0.35})`
    ctx.fillRect(rnd() * W - 60, y, 60 + rnd() * 380, 0.6 + rnd() * 0.8)
  }
  const t = new THREE.CanvasTexture(c)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.repeat.set(1, 3)
  t.anisotropy = 4
  return t
}
