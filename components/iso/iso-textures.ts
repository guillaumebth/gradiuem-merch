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

// Signalétique de labo au sol, comme sur les planches scientifiques : marquages d'angle autour des
// socles, cote de l'alignement, repères en croix, noms de zones, échelle. Une seule texture
// transparente posée sur tout le sol.
// Repère : (x, z) de la scène en mètres ; le haut de la texture est le fond de la pièce (z = −Z).
export function floorMarks(
  X: number,
  Z: number,
  plinths: readonly { x: number; z: number; size: number; label: string }[],
  zones: { x: number; z: number; title: string; sub: string }[],
) {
  const PPM = 480 // pixels par mètre
  const W = Math.round(X * 2 * PPM)
  const H = Math.round(Z * 2 * PPM)
  const { c, ctx } = canvas(W, H)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  const px = (x: number) => (x + X) * PPM
  const pz = (z: number) => (z + Z) * PPM
  const m = (v: number) => v * PPM
  const mono = () => {
    const v = getComputedStyle(document.documentElement).getPropertyValue("--font-plex-mono-src").trim()
    return v || "ui-monospace, monospace"
  }
  const draw = () => {
    ctx.clearRect(0, 0, W, H)
    const ink = "rgba(30,34,40,0.78)"
    const faint = "rgba(30,34,40,0.3)"
    ctx.strokeStyle = ink
    ctx.fillStyle = ink
    ctx.lineCap = "square"
    const fav = (s: number) => `${m(s)}px "Favorit Store", "Helvetica Neue", Arial, sans-serif`
    const mon = (s: number) => `${m(s)}px ${mono()}`

    // trame de petites croix tous les 50 cm, comme une grille de planche
    ctx.strokeStyle = faint
    ctx.lineWidth = m(0.003)
    for (let x = -X + 0.5; x < X - 0.2; x += 0.5) {
      for (let z = -Z + 0.5; z < Z - 0.2; z += 0.5) {
        ctx.beginPath()
        ctx.moveTo(px(x) - m(0.02), pz(z))
        ctx.lineTo(px(x) + m(0.02), pz(z))
        ctx.moveTo(px(x), pz(z) - m(0.02))
        ctx.lineTo(px(x), pz(z) + m(0.02))
        ctx.stroke()
      }
    }

    // marquages d'angle autour de chaque socle (adhésif), et son numéro devant
    ctx.strokeStyle = ink
    ctx.lineWidth = m(0.008)
    for (const p of plinths) {
      const h = p.size / 2 + 0.05
      const l = 0.08
      for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        const cx = px(p.x + sx * h)
        const cz = pz(p.z + sz * h)
        ctx.beginPath()
        ctx.moveTo(cx - sx * m(l), cz)
        ctx.lineTo(cx, cz)
        ctx.lineTo(cx, cz - sz * m(l))
        ctx.stroke()
      }
      ctx.font = mon(0.034)
      ctx.fillText(p.label, px(p.x + h + 0.025), pz(p.z + 0.012))
    }

    // cote de l'alignement des socles, devant eux
    if (plinths.length > 1) {
      const z0 = Math.min(...plinths.map((p) => p.z - p.size / 2))
      const z1 = Math.max(...plinths.map((p) => p.z + p.size / 2))
      const x = Math.max(...plinths.map((p) => p.x + p.size / 2)) + 0.2
      ctx.lineWidth = m(0.004)
      ctx.beginPath()
      ctx.moveTo(px(x), pz(z0))
      ctx.lineTo(px(x), pz(z1))
      for (const z of [z0, z1]) {
        ctx.moveTo(px(x) - m(0.03), pz(z))
        ctx.lineTo(px(x) + m(0.03), pz(z))
        // petites flèches
        const d = z === z0 ? 1 : -1
        ctx.moveTo(px(x) - m(0.012), pz(z + d * 0.03))
        ctx.lineTo(px(x), pz(z))
        ctx.lineTo(px(x) + m(0.012), pz(z + d * 0.03))
      }
      ctx.stroke()
      ctx.save()
      ctx.translate(px(x) - m(0.018), pz((z0 + z1) / 2))
      ctx.rotate(-Math.PI / 2)
      ctx.textAlign = "center"
      ctx.font = mon(0.03)
      ctx.fillText(`${Math.round((z1 - z0) * 1000)}`, 0, 0)
      ctx.restore()
    }

    // noms de zones
    for (const zn of zones) {
      ctx.font = fav(0.05)
      ctx.fillText(zn.title, px(zn.x), pz(zn.z))
      ctx.fillRect(px(zn.x), pz(zn.z) + m(0.02), m(0.22), m(0.005))
      ctx.font = mon(0.026)
      ctx.fillText(zn.sub, px(zn.x), pz(zn.z) + m(0.06))
    }

    // repère en croix au centre de la pièce, avec ses coordonnées
    const cx = 0.15
    const cz = 0.55
    ctx.lineWidth = m(0.004)
    ctx.beginPath()
    ctx.arc(px(cx), pz(cz), m(0.05), 0, Math.PI * 2)
    ctx.moveTo(px(cx) - m(0.1), pz(cz))
    ctx.lineTo(px(cx) + m(0.1), pz(cz))
    ctx.moveTo(px(cx), pz(cz) - m(0.1))
    ctx.lineTo(px(cx), pz(cz) + m(0.1))
    ctx.stroke()
    ctx.font = mon(0.024)
    ctx.fillText(`X ${cx.toFixed(2)}  Z ${cz.toFixed(2)}`, px(cx) + m(0.065), pz(cz) - m(0.065))

    // échelle, dans le coin avant
    const sx = X - 0.75
    const sz = Z - 0.22
    ctx.lineWidth = m(0.004)
    ctx.beginPath()
    ctx.moveTo(px(sx), pz(sz))
    ctx.lineTo(px(sx + 0.5), pz(sz))
    for (let i = 0; i <= 5; i++) {
      const k = i % 5 === 0 ? 0.025 : 0.012
      ctx.moveTo(px(sx + i * 0.1), pz(sz))
      ctx.lineTo(px(sx + i * 0.1), pz(sz) - m(k))
    }
    ctx.stroke()
    ctx.font = mon(0.024)
    ctx.fillText("0", px(sx) - m(0.006), pz(sz) + m(0.035))
    ctx.fillText("50 CM", px(sx + 0.5) - m(0.03), pz(sz) + m(0.035))
    t.needsUpdate = true
  }
  draw()
  void document.fonts?.ready.then(draw)
  return t
}
