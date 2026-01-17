import { createClient } from "@/lib/supabase/server"
import { notFound } from "next/navigation"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Settings, Grid3x3 } from "lucide-react"
import Link from "next/link"
import type { UserStats } from "@/lib/types"
import { FollowButton } from "@/components/follow-button"

interface ProfilePageProps {
  params: Promise<{ username: string }>
}

export default async function ProfilePage({ params }: ProfilePageProps) {
  const { username } = await params
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    notFound()
  }

  // Get profile by username
  const { data: profile } = await supabase.from("profiles").select("*").eq("username", username).single()

  if (!profile) {
    notFound()
  }

  // Get user stats
  const { data: stats } = await supabase.rpc("get_user_stats", {
    user_id_param: profile.id,
  })

  const userStats: UserStats = stats?.[0] || {
    posts_count: 0,
    followers_count: 0,
    following_count: 0,
  }

  // Get user posts
  const { data: posts } = await supabase
    .from("posts")
    .select("*")
    .eq("user_id", profile.id)
    .order("created_at", { ascending: false })

  const isOwnProfile = user.id === profile.id

  // Check if current user follows this profile
  let isFollowing = false
  if (!isOwnProfile) {
    const { data: followData } = await supabase
      .from("follows")
      .select("id")
      .eq("follower_id", user.id)
      .eq("following_id", profile.id)
      .maybeSingle()

    isFollowing = !!followData
  }

  return (
    <div className="container max-w-4xl mx-auto p-4">
      {/* Profile header */}
      <div className="flex flex-col md:flex-row items-start md:items-center gap-6 mb-8">
        {/* Avatar */}
        <Avatar className="h-32 w-32">
          <AvatarImage src={profile.avatar_url || undefined} alt={profile.display_name || profile.username} />
          <AvatarFallback className="text-4xl">
            {(profile.display_name || profile.username)[0].toUpperCase()}
          </AvatarFallback>
        </Avatar>

        {/* Profile info */}
        <div className="flex-1 w-full">
          <div className="flex flex-col sm:flex-row sm:items-center gap-4 mb-4">
            <h1 className="text-2xl font-bold">{profile.username}</h1>
            {isOwnProfile ? (
              <Button asChild variant="secondary">
                <Link href="/settings/profile">
                  <Settings className="h-4 w-4 mr-2" />
                  Editar perfil
                </Link>
              </Button>
            ) : (
              <FollowButton userId={profile.id} initialIsFollowing={isFollowing} />
            )}
          </div>

          {/* Stats */}
          <div className="flex gap-6 mb-4">
            <div>
              <span className="font-bold">{userStats.posts_count}</span>{" "}
              <span className="text-muted-foreground">posts</span>
            </div>
            <Link href={`/profile/${profile.username}/followers`} className="hover:text-primary">
              <span className="font-bold">{userStats.followers_count}</span>{" "}
              <span className="text-muted-foreground">seguidores</span>
            </Link>
            <Link href={`/profile/${profile.username}/following`} className="hover:text-primary">
              <span className="font-bold">{userStats.following_count}</span>{" "}
              <span className="text-muted-foreground">seguindo</span>
            </Link>
          </div>

          {/* Bio */}
          <div>
            <p className="font-semibold">{profile.display_name}</p>
            {profile.bio && <p className="text-sm mt-1 whitespace-pre-wrap">{profile.bio}</p>}
          </div>
        </div>
      </div>

      {/* Tabs */}
      <Tabs defaultValue="posts" className="w-full">
        <TabsList className="w-full justify-start border-t border-border">
          <TabsTrigger value="posts" className="gap-2">
            <Grid3x3 className="h-4 w-4" />
            Posts
          </TabsTrigger>
        </TabsList>
        <TabsContent value="posts" className="mt-6">
          {posts && posts.length > 0 ? (
            <div className="post-grid">
              {posts.map((post) => (
                <Link key={post.id} href={`/post/${post.id}`}>
                  <div className="aspect-square relative group cursor-pointer overflow-hidden">
                    <img
                      src={post.image_url || "/placeholder.svg"}
                      alt={post.caption || "Post"}
                      className="w-full h-full object-cover transition-transform group-hover:scale-105"
                    />
                  </div>
                </Link>
              ))}
            </div>
          ) : (
            <div className="text-center py-12">
              <p className="text-muted-foreground">Nenhum post ainda</p>
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  )
}
