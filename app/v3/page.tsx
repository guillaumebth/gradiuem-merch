import type { Metadata } from "next"

import { IsoStore } from "@/components/iso/iso-store"

export const metadata: Metadata = {
  title: "Gradium — Showroom iso",
}

export default function IsoStorePage() {
  return <IsoStore />
}
