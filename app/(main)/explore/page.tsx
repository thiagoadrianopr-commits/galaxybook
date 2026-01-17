"use client"

import { useEffect, useState } from "react"
import { createClient } from "@/lib/supabase/client"
import { Loader2 } from "lucide-react"
import Link from "next/link"
import type { Post } from "@/lib/types"

export default function ExplorePage() {
  const [posts, setPosts] = useState<Post[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const supabase = createClient()

  useEffect(() => {
    loadPosts()
  }, [])

  async function loadPosts() {
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (!user) return

      const { data, error } = await supabase.rpc("get_explore_posts", {
        user_id_param: user.id,
        limit_param: 50,
        offset_param: 0,
      })

      if (error) throw error

      setPosts(data || [])
    } catch (error) {
      console.error("Error loading posts:", error)
    } finally {
      setIsLoading(false)
    }
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[50vh]">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    )
  }

  return (
    <div className="container max-w-7xl mx-auto p-4">
      <h1 className="text-2xl font-bold mb-6">Explorar</h1>
      {posts.length > 0 ? (
        <div className="post-grid">
          {posts.map((post) => (
            <Link key={post.id} href={`/post/${post.id}`}>
              <div className="aspect-square relative group cursor-pointer overflow-hidden rounded-sm">
                <img
                  src={post.image_url || "/placeholder.svg"}
                  alt={post.caption || "Post"}
                  className="w-full h-full object-cover transition-transform group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-black/0 group-hover:bg-black/30 transition-colors flex items-center justify-center gap-6 opacity-0 group-hover:opacity-100">
                  <div className="flex items-center gap-2 text-white font-semibold">
                    <span>{post.likes_count}</span>
                  </div>
                </div>
              </div>
            </Link>
          ))}
        </div>
      ) : (
        <div className="text-center py-12">
          <p className="text-muted-foreground">Nenhum post encontrado</p>
        </div>
      )}
    </div>
  )
}
