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
