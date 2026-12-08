import type { Metadata } from "next"

import { Showroom } from "@/components/showroom/showroom"

export const metadata: Metadata = {
  title: "Gradium — Showroom",
}

export default function ShowroomPage() {
  return <Showroom />
}
