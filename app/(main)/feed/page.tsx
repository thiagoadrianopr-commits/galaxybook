"use client"

import { useEffect, useState } from "react"
import { createClient } from "@/lib/supabase/client"
import { useAuth } from "@/lib/auth-context"
import { PostCard } from "@/components/post-card"
import { StoriesBar } from "@/components/stories-bar"
import { Loader2 } from "lucide-react"
import type { Post } from "@/lib/types"

export default function FeedPage() {
  const [posts, setPosts] = useState<Post[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const supabase = createClient()
  const { user } = useAuth()

  useEffect(() => {
    if (user) {
      loadFeed()
    }
  }, [user])

  async function loadFeed() {
    if (!user) return

    try {
      const { data, error } = await supabase.rpc("get_user_feed", {
        user_id_param: user.id,
        limit_param: 50,
        offset_param: 0,
      })

      if (error) throw error

      setPosts(data || [])
    } catch (error) {
      console.error("Error loading feed:", error)
    } finally {
      setIsLoading(false)
    }
  }

  async function handleLike(postId: string) {
    if (!user) return

    try {
      await supabase.from("likes").insert({
        user_id: user.id,
        post_id: postId,
      })
    } catch (error) {
      console.error("Error liking post:", error)
    }
  }

  async function handleUnlike(postId: string) {
    if (!user) return

    try {
      await supabase.from("likes").delete().match({
        user_id: user.id,
        post_id: postId,
      })
    } catch (error) {
      console.error("Error unliking post:", error)
    }
  }

  function handleDelete(postId: string) {
    setPosts((prev) => prev.filter((p) => p.id !== postId))
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[50vh]">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    )
  }

  return (
    <div>
      <StoriesBar />

      <div className="container max-w-2xl mx-auto p-4">
        <div className="space-y-6">
          {posts.length > 0 ? (
            posts.map((post) => (
              <PostCard
                key={post.id}
                post={post}
                currentUserId={user?.id}
                onLike={handleLike}
                onUnlike={handleUnlike}
                onDelete={handleDelete}
              />
            ))
          ) : (
            <div className="text-center py-12">
              <p className="text-muted-foreground">Nenhum post no seu feed ainda</p>
              <p className="text-sm text-muted-foreground mt-2">Siga pessoas para ver posts aqui</p>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
