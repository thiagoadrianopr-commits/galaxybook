import { Suspense } from "react"
import { SearchContent } from "@/components/search-content"

export default function SearchPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-muted-foreground">Carregando...</div>}>
      <SearchContent />
    </Suspense>
  )
}
