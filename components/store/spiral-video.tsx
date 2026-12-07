// La spirale de la cochlée animée : une boucle vidéo de 5 s (1080 × 1350) posée librement,
// à la place exacte de l'ancienne spirale fixe de la maquette.
//
// Fond : la vidéo a un fond gris #e9e9e9, plus foncé que la page (#f2f2f2).
// « brightness » pousse ce gris au blanc pur, puis le mode « multiply » rend le blanc transparent.
// Le cadre porte le gris de la page pour que le mélange se fasse avec lui
// (la colonne « collante » isole ses enfants du reste de la page).

const s = (n: number) => `calc(${n} * var(--s))`

// 1 px de la vidéo = 0.34444 px de la maquette ; coin haut-gauche de la vidéo dans la maquette
const scale = 0.34444
const x = 501.1
const y = 606.3

export function SpiralVideo({ originX, originY }: { originX: number; originY: number }) {
  return (
    <figure
      className="pointer-events-none absolute bg-store-canvas"
      style={{
        left: s(x - originX),
        top: s(y - originY),
        width: s(1080 * scale),
        height: s(1350 * scale),
      }}
    >
      <video
        src="/store/spiral-loop.mp4"
        poster="/store/spiral-loop-poster.jpg"
        autoPlay
        muted
        loop
        playsInline
        aria-label="Animation : le G de Gradium tracé sur la spirale de la cochlée"
        className="size-full mix-blend-multiply brightness-[1.12]"
      />
    </figure>
  )
}
