import type { Metadata } from "next"
import { EB_Garamond, Geist_Mono, IBM_Plex_Mono, Inter } from "next/font/google"
import { Toaster } from "sonner"

import "./globals.css"
import { ThemeProvider } from "@/components/theme-provider"
import { cn } from "@/lib/utils"

const fontSans = Inter({
  subsets: ["latin"],
  variable: "--font-sans",
})

const fontMono = Geist_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
})

// Polices des annotations du schéma de Gabor
const fontPlexMono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-plex-mono-src",
})

const fontGaramond = EB_Garamond({
  subsets: ["latin"],
  style: "italic",
  variable: "--font-garamond-src",
})

export const metadata: Metadata = {
  title: "Gradium Merch",
  description: "Le merch Gradium : vêtements et accessoires inspirés des planches scientifiques du son.",
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html
      lang="fr"
      suppressHydrationWarning
      className={cn("font-sans antialiased", fontSans.variable, fontMono.variable, fontPlexMono.variable, fontGaramond.variable)}
    >
      <body>
        <ThemeProvider>
          {children}
          <Toaster />
        </ThemeProvider>
      </body>
    </html>
  )
}
