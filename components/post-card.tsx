"use client"

import { useState } from "react"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import { Heart, MessageCircle, MoreHorizontal, Trash2 } from "lucide-react"
import Link from "next/link"
import type { Post } from "@/lib/types"
import { formatDistanceToNow } from "date-fns"
import { ptBR } from "date-fns/locale"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { createClient } from "@/lib/supabase/client"
import { useRouter } from "next/navigation"

interface PostCardProps {
  post: Post
  currentUserId?: string
  onLike?: (postId: string) => void
  onUnlike?: (postId: string) => void
  onDelete?: (postId: string) => void
}

export function PostCard({ post, currentUserId, onLike, onUnlike, onDelete }: PostCardProps) {
  const [isLiked, setIsLiked] = useState(post.is_liked)
  const [likesCount, setLikesCount] = useState(post.likes_count)
  const [isDeleting, setIsDeleting] = useState(false)
  const router = useRouter()
  const supabase = createClient()

  const isOwner = currentUserId === post.user_id

  const handleLike = async () => {
    if (isLiked) {
      setIsLiked(false)
      setLikesCount((prev) => prev - 1)
      onUnlike?.(post.id)
    } else {
      setIsLiked(true)
      setLikesCount((prev) => prev + 1)
      onLike?.(post.id)
    }
  }

  const handleDelete = async () => {
    if (!confirm("Tem certeza que deseja apagar este post?")) return

    setIsDeleting(true)
    try {
      // Delete post image from storage
      if (post.image_url) {
        const imagePath = post.image_url.split("/").pop()
        if (imagePath) {
          await supabase.storage.from("posts").remove([`${post.user_id}/${imagePath}`])
        }
      }

      // Delete post from database (likes and comments will cascade delete)
      const { error } = await supabase.from("posts").delete().eq("id", post.id)

      if (error) throw error

      // Call parent callback
      onDelete?.(post.id)

      // Refresh the page
      router.refresh()
    } catch (error) {
      console.error("Error deleting post:", error)
      alert("Erro ao apagar post")
    } finally {
      setIsDeleting(false)
    }
  }

  return (
    <article className="bg-card border border-border rounded-lg overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between p-3">
        <Link href={`/profile/${post.username}`} className="flex items-center gap-3">
          <Avatar className="h-10 w-10">
            <AvatarImage src={post.avatar_url || undefined} alt={post.username} />
            <AvatarFallback>{(post.display_name || post.username)[0].toUpperCase()}</AvatarFallback>
          </Avatar>
          <div className="flex flex-col">
            <span className="font-semibold text-sm">{post.display_name || post.username}</span>
            <span className="text-xs text-muted-foreground">
              {formatDistanceToNow(new Date(post.created_at), { addSuffix: true, locale: ptBR })}
            </span>
          </div>
        </Link>

        {isOwner && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" disabled={isDeleting}>
                <MoreHorizontal className="h-5 w-5" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={handleDelete} className="text-red-600 focus:text-red-600">
                <Trash2 className="h-4 w-4 mr-2" />
                Apagar post
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>

      {/* Image */}
      <Link href={`/post/${post.id}`}>
        <div className="aspect-square w-full bg-muted">
          <img
            src={post.image_url || "/placeholder.svg"}
            alt={post.caption || "Post"}
            className="w-full h-full object-cover"
          />
        </div>
      </Link>

      {/* Actions */}
      <div className="p-3 space-y-2">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" onClick={handleLike} className={isLiked ? "text-red-500" : ""}>
            <Heart className={`h-6 w-6 ${isLiked ? "fill-current" : ""}`} />
          </Button>
          <Link href={`/post/${post.id}`}>
            <Button variant="ghost" size="icon">
              <MessageCircle className="h-6 w-6" />
            </Button>
          </Link>
        </div>

        {/* Likes count */}
        <div>
          <span className="font-semibold text-sm">{likesCount} curtidas</span>
        </div>

        {/* Caption */}
        {post.caption && (
          <div className="text-sm">
            <Link href={`/profile/${post.username}`} className="font-semibold mr-2">
              {post.username}
            </Link>
            <span>{post.caption}</span>
          </div>
        )}

        {/* Comments count */}
        {post.comments_count !== undefined && post.comments_count > 0 && (
          <Link href={`/post/${post.id}`}>
            <p className="text-sm text-muted-foreground">Ver todos os {post.comments_count} comentários</p>
          </Link>
        )}
      </div>
    </article>
  )
}
