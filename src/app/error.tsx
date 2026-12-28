"use client"

import { Button } from "@/components/ui/button"

export default function ErrorPage({
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  return (
    <div className="mx-auto flex min-h-[60dvh] max-w-lg flex-col items-center justify-center gap-4 px-6 text-center">
      <h1 className="font-heading text-3xl">Ralat tidak dijangka</h1>
      <p className="text-sm leading-6 text-muted-foreground">
        Halaman ini menghadapi ralat semasa dimuatkan. Data yang telah disimpan tidak terjejas.
      </p>
      <Button type="button" className="h-11 rounded-xl" onClick={() => reset()}>
        Cuba muat semula
      </Button>
    </div>
  )
}
