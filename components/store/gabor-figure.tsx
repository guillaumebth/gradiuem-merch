// Le grain de Gabor animé : une boucle vidéo de 5 s (1920 × 1080) à la place du schéma fixe.
//
// Cadre : le même rectangle que l'ancien schéma dans la maquette (coin à (18, 586), 324 × 292).
// La vidéo est plus grande que ce cadre : on la place pour que le dessin tombe pile au bon endroit,
// et le cadre coupe les marges vides autour.
//
// Fond : la vidéo a un fond gris #ececec, un peu plus foncé que la page (#f2f2f2).
// « brightness » pousse ce gris au blanc pur, puis le mode « multiply » rend le blanc transparent :
// il ne reste que les traits bleus, posés sur le gris de la page.

const s = (n: number) => `calc(${n} * var(--s))`

// 1 px de la vidéo = 0.3285 px de la maquette
const scale = 0.3285

export function GaborFigure() {
  return (
    // Le cadre porte le gris de la page : la colonne « collante » isole ses enfants,
    // donc le mode multiply a besoin d'un fond peint juste derrière la vidéo.
    <figure className="relative overflow-hidden bg-store-canvas" style={{ width: s(324), height: s(292), marginLeft: s(-2) }}>
      <video
        src="/store/gabor-loop.mp4"
        poster="/store/gabor-loop-poster.jpg"
        autoPlay
        muted
        loop
        playsInline
        aria-label="Animation du grain de Gabor"
        className="absolute max-w-none mix-blend-multiply brightness-[1.1]"
        style={{
          left: s(-153.87),
          top: s(-33.8),
          width: s(1920 * scale),
          height: s(1080 * scale),
        }}
      />
    </figure>
  )
}
