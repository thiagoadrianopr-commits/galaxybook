"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Loader2 } from "lucide-react"
import { createClient } from "@/lib/supabase/client"
import { useToast } from "@/hooks/use-toast"
import { useRouter } from "next/navigation"

interface FollowButtonProps {
  userId: string
  initialIsFollowing: boolean
}

export function FollowButton({ userId, initialIsFollowing }: FollowButtonProps) {
  const [isFollowing, setIsFollowing] = useState(initialIsFollowing)
  const [isLoading, setIsLoading] = useState(false)
  const supabase = createClient()
  const { toast } = useToast()
  const router = useRouter()

  const handleFollow = async () => {
    if (isLoading) return

    setIsLoading(true)
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (!user) return

      if (isFollowing) {
        // Unfollow
        const { error } = await supabase.from("follows").delete().match({
          follower_id: user.id,
          following_id: userId,
        })

        if (error) throw error

        setIsFollowing(false)
        toast({
          title: "Deixou de seguir",
        })
      } else {
        // Follow
        const { error } = await supabase.from("follows").insert({
          follower_id: user.id,
          following_id: userId,
        })

        if (error) throw error

        setIsFollowing(true)
        toast({
          title: "Agora você está seguindo",
        })
      }

      router.refresh()
    } catch (error) {
      console.error("Error toggling follow:", error)
      toast({
        title: "Erro",
        description: "Não foi possível realizar a ação",
        variant: "destructive",
      })
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <Button onClick={handleFollow} variant={isFollowing ? "secondary" : "default"} disabled={isLoading}>
      {isLoading ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : null}
      {isFollowing ? "Seguindo" : "Seguir"}
    </Button>
  )
}
