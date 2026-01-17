"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Heart } from "lucide-react"
import { createClient } from "@/lib/supabase/client"
import { useToast } from "@/hooks/use-toast"

interface PostActionsProps {
  postId: string
  initialIsLiked: boolean
  initialLikesCount: number
}

export function PostActions({ postId, initialIsLiked, initialLikesCount }: PostActionsProps) {
  const [isLiked, setIsLiked] = useState(initialIsLiked)
  const [likesCount, setLikesCount] = useState(initialLikesCount)
  const [isLoading, setIsLoading] = useState(false)
  const supabase = createClient()
  const { toast } = useToast()

  const handleLike = async () => {
    if (isLoading) return

    setIsLoading(true)
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (!user) return

      if (isLiked) {
        // Unlike
        const { error } = await supabase.from("likes").delete().match({
          user_id: user.id,
          post_id: postId,
        })

        if (error) throw error

        setIsLiked(false)
        setLikesCount((prev) => prev - 1)
      } else {
        // Like
        const { error } = await supabase.from("likes").insert({
          user_id: user.id,
          post_id: postId,
        })

        if (error) throw error

        setIsLiked(true)
        setLikesCount((prev) => prev + 1)
      }
    } catch (error) {
      console.error("Error toggling like:", error)
      toast({
        title: "Erro",
        description: "Não foi possível curtir o post",
        variant: "destructive",
      })
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="space-y-2">
      <Button
        variant="ghost"
        size="icon"
        onClick={handleLike}
        disabled={isLoading}
        className={isLiked ? "text-red-500" : ""}
      >
        <Heart className={`h-6 w-6 ${isLiked ? "fill-current" : ""}`} />
      </Button>
      <p className="font-semibold text-sm">{likesCount} curtidas</p>
    </div>
  )
}
