"use client"

import { useEffect, useState } from "react"
import { createClient } from "@/lib/supabase/client"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Plus } from "lucide-react"
import Link from "next/link"
import type { StoryUser } from "@/lib/types"

export function StoriesBar() {
  const [storyUsers, setStoryUsers] = useState<StoryUser[]>([])
  const [currentUserId, setCurrentUserId] = useState<string | null>(null)
  const supabase = createClient()

  useEffect(() => {
    loadStories()
  }, [])

  async function loadStories() {
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (!user) return

      setCurrentUserId(user.id)

      const { data, error } = await supabase.rpc("get_following_stories", {
        user_id_param: user.id,
      })

      if (error) throw error

      setStoryUsers(data || [])
    } catch (error) {
      console.error("Error loading stories:", error)
    }
  }

  return (
    <div className="border-b border-border bg-card">
      <div className="container max-w-2xl mx-auto p-4">
        <div className="flex gap-4 overflow-x-auto scrollbar-hide">
          {/* Add story button */}
          <Link href="/stories/create" className="flex flex-col items-center gap-2 flex-shrink-0">
            <div className="relative">
              <Avatar className="h-16 w-16 ring-2 ring-border">
                <AvatarFallback>
                  <Plus className="h-6 w-6" />
                </AvatarFallback>
              </Avatar>
            </div>
            <span className="text-xs text-muted-foreground">Seu story</span>
          </Link>

          {/* Story users */}
          {storyUsers.map((storyUser) => (
            <Link
              key={storyUser.user_id}
              href={`/stories/${storyUser.user_id}`}
              className="flex flex-col items-center gap-2 flex-shrink-0"
            >
              <div className="relative">
                <Avatar
                  className={`h-16 w-16 ring-2 ${storyUser.has_unseen ? "ring-primary" : "ring-muted"} ${storyUser.user_id === currentUserId ? "ring-muted" : ""}`}
                >
                  <AvatarImage src={storyUser.avatar_url || undefined} alt={storyUser.username} />
                  <AvatarFallback>{(storyUser.display_name || storyUser.username)[0].toUpperCase()}</AvatarFallback>
                </Avatar>
              </div>
              <span className="text-xs text-center max-w-[64px] truncate">
                {storyUser.user_id === currentUserId ? "Você" : storyUser.username}
              </span>
            </Link>
          ))}
        </div>
      </div>
    </div>
  )
}
