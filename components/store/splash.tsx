import Image from "next/image"

// L'écran d'accueil de l'ancienne version : logo Gradium:Shop et « /Welcome to the store »,
// 750 ms à l'écran puis un fondu de 250 ms (animation « shop-splash » dans globals.css).
// Pur CSS : il s'affiche dès le premier rendu, sans attendre le JavaScript.
export function Splash() {
  return (
    <div
      aria-hidden
      className="pointer-events-none fixed inset-0 z-50 flex animate-[shop-splash_1s_ease_forwards] items-center justify-center bg-store-canvas"
      style={{ gap: "calc(var(--u) * 3)" }}
    >
      <Image src="/shop/logo.svg" alt="" width={926} height={152} priority className="h-auto w-[calc(var(--u)*86.45)]" />
      <span className="text-[calc(var(--u)*14)] font-bold tracking-[-0.05em] whitespace-nowrap">/Welcome to the store</span>
    </div>
  )
}
