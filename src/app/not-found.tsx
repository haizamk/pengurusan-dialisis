import Link from "next/link"
import { buttonVariants } from "@/components/ui/button"
import { cn } from "@/lib/utils"

export default function NotFound() {
  return (
    <div className="mx-auto flex min-h-[60dvh] max-w-lg flex-col items-center justify-center gap-4 px-6 text-center">
      <p className="text-xs font-bold tracking-[0.2em] text-primary uppercase">404</p>
      <h1 className="font-heading text-3xl">Halaman tidak dijumpai</h1>
      <p className="text-sm leading-6 text-muted-foreground">
        Laluan yang anda buka tiada dalam portal ini.
      </p>
      <Link href="/" className={cn(buttonVariants(), "h-11 rounded-xl")}>
        Kembali ke papan pemuka
      </Link>
    </div>
  )
}
