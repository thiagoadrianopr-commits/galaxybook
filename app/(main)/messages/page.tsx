import { Suspense } from "react"
import { MessagesContent } from "@/components/messages-content"

export default function MessagesPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-muted-foreground">Carregando...</div>}>
      <MessagesContent />
    </Suspense>
  )
}
