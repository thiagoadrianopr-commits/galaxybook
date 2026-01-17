import { createClient } from "@/lib/supabase/server"
import { notFound, redirect } from "next/navigation"
import { Card, CardContent } from "@/components/ui/card"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import Link from "next/link"
import { formatDistanceToNow } from "date-fns"
import { ptBR } from "date-fns/locale"
import type { Post, Comment } from "@/lib/types"
import { PostActions } from "@/components/post-actions"
import { CommentsList } from "@/components/comments-list"

interface PostPageProps {
  params: Promise<{ id: string }>
}

export default async function PostPage({ params }: PostPageProps) {
  const { id } = await params
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    redirect("/auth/login")
  }

  // Get post
  const { data: postData } = await supabase
    .from("posts")
    .select(
      `
      *,
      profiles:user_id (username, display_name, avatar_url)
    `,
    )
    .eq("id", id)
    .single()

  if (!postData) {
    notFound()
  }

  // Get likes count and check if user liked
  const { count: likesCount } = await supabase
    .from("likes")
    .select("*", { count: "exact", head: true })
    .eq("post_id", id)

  const { data: userLike } = await supabase
    .from("likes")
    .select("id")
    .eq("post_id", id)
    .eq("user_id", user.id)
    .maybeSingle()

  // Get comments
  const { data: commentsData } = await supabase
    .from("comments")
    .select(
      `
      *,
      profiles:user_id (username, display_name, avatar_url)
    `,
    )
    .eq("post_id", id)
    .order("created_at", { ascending: true })

  const post: Post = {
    id: postData.id,
    user_id: postData.user_id,
    image_url: postData.image_url,
    caption: postData.caption,
    created_at: postData.created_at,
    username: postData.profiles.username,
    display_name: postData.profiles.display_name,
    avatar_url: postData.profiles.avatar_url,
    likes_count: likesCount || 0,
    comments_count: commentsData?.length || 0,
    is_liked: !!userLike,
  }

  const comments: Comment[] =
    commentsData?.map((c) => ({
      id: c.id,
      user_id: c.user_id,
      post_id: c.post_id,
      content: c.content,
      created_at: c.created_at,
      username: c.profiles.username,
      display_name: c.profiles.display_name,
      avatar_url: c.profiles.avatar_url,
    })) || []

  const currentUserId = user.id

  return (
    <div className="container max-w-5xl mx-auto p-4">
      <div className="grid md:grid-cols-2 gap-4">
        {/* Post image */}
        <div className="md:sticky md:top-4 h-fit">
          <div className="aspect-square w-full bg-muted rounded-lg overflow-hidden">
            <img
              src={post.image_url || "/placeholder.svg"}
              alt={post.caption || "Post"}
              className="w-full h-full object-cover"
            />
          </div>
        </div>

        {/* Post details and comments */}
        <div className="space-y-4">
          <Card>
            <CardContent className="p-4">
              {/* Post header */}
              <Link href={`/profile/${post.username}`} className="flex items-center gap-3 mb-4">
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

              {/* Actions */}
              <div className="mb-4 pb-4 border-b border-border">
                <PostActions postId={post.id} initialIsLiked={post.is_liked} initialLikesCount={post.likes_count} />
              </div>

              {/* Caption */}
              {post.caption && (
                <div className="mb-4 pb-4 border-b border-border">
                  <div className="flex gap-2">
                    <Link href={`/profile/${post.username}`} className="font-semibold text-sm">
                      {post.username}
                    </Link>
                    <p className="text-sm">{post.caption}</p>
                  </div>
                </div>
              )}

              {/* Comments */}
              <CommentsList postId={post.id} initialComments={comments} currentUserId={currentUserId} />
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}
