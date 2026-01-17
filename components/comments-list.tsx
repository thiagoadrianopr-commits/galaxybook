"use client"

import { useState } from "react"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import { Trash2 } from "lucide-react"
import Link from "next/link"
import { formatDistanceToNow } from "date-fns"
import { ptBR } from "date-fns/locale"
import type { Comment } from "@/lib/types"
import { CommentForm } from "@/components/comment-form"
import { createClient } from "@/lib/supabase/client"
import { useToast } from "@/hooks/use-toast"
import { useRouter } from "next/navigation"

interface CommentsListProps {
  postId: string
  initialComments: Comment[]
  currentUserId: string
}

export function CommentsList({ postId, initialComments, currentUserId }: CommentsListProps) {
  const [comments, setComments] = useState<Comment[]>(initialComments)
  const supabase = createClient()
  const { toast } = useToast()
  const router = useRouter()

  const handleAddComment = async (content: string) => {
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (!user) return

      // Get current user profile
      const { data: profile } = await supabase.from("profiles").select("*").eq("id", user.id).single()

      if (!profile) return

      // Insert comment
      const { data, error } = await supabase
        .from("comments")
        .insert({
          user_id: user.id,
          post_id: postId,
          content,
        })
        .select()
        .single()

      if (error) throw error

      // Add to local state
      const newComment: Comment = {
        id: data.id,
        user_id: data.user_id,
        post_id: data.post_id,
        content: data.content,
        created_at: data.created_at,
        username: profile.username,
        display_name: profile.display_name,
        avatar_url: profile.avatar_url,
      }

      setComments([...comments, newComment])

      toast({
        title: "Sucesso",
        description: "Comentário adicionado",
      })

      router.refresh()
    } catch (error) {
      console.error("Error adding comment:", error)
      toast({
        title: "Erro",
        description: "Não foi possível adicionar o comentário",
        variant: "destructive",
      })
    }
  }

  const handleDeleteComment = async (commentId: string) => {
    try {
      const { error } = await supabase.from("comments").delete().eq("id", commentId)

      if (error) throw error

      setComments(comments.filter((c) => c.id !== commentId))

      toast({
        title: "Sucesso",
        description: "Comentário removido",
      })

      router.refresh()
    } catch (error) {
      console.error("Error deleting comment:", error)
      toast({
        title: "Erro",
        description: "Não foi possível remover o comentário",
        variant: "destructive",
      })
    }
  }

  return (
    <div className="space-y-4">
      <div className="space-y-4 max-h-96 overflow-y-auto">
        {comments.map((comment) => (
          <div key={comment.id} className="flex gap-3">
            <Link href={`/profile/${comment.username}`}>
              <Avatar className="h-8 w-8">
                <AvatarImage src={comment.avatar_url || undefined} alt={comment.username} />
                <AvatarFallback>{(comment.display_name || comment.username)[0].toUpperCase()}</AvatarFallback>
              </Avatar>
            </Link>
            <div className="flex-1">
              <div className="flex items-baseline gap-2">
                <Link href={`/profile/${comment.username}`} className="font-semibold text-sm">
                  {comment.username}
                </Link>
                <span className="text-xs text-muted-foreground">
                  {formatDistanceToNow(new Date(comment.created_at), { addSuffix: true, locale: ptBR })}
                </span>
              </div>
              <p className="text-sm mt-1">{comment.content}</p>
            </div>
            {comment.user_id === currentUserId && (
              <Button variant="ghost" size="icon" onClick={() => handleDeleteComment(comment.id)}>
                <Trash2 className="h-4 w-4 text-muted-foreground hover:text-destructive" />
              </Button>
            )}
          </div>
        ))}
        {comments.length === 0 && (
          <p className="text-sm text-muted-foreground text-center py-4">Nenhum comentário ainda</p>
        )}
      </div>

      {/* Add comment form */}
      <div className="pt-4 border-t border-border">
        <CommentForm onSubmit={handleAddComment} />
      </div>
    </div>
  )
}
