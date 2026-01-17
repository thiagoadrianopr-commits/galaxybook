import { createClient } from "@/lib/supabase/server"
import { notFound } from "next/navigation"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import Link from "next/link"
import { FollowButton } from "@/components/follow-button"

interface FollowersPageProps {
  params: Promise<{ username: string }>
}

export default async function FollowersPage({ params }: FollowersPageProps) {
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

  // Get followers
  const { data: followersData } = await supabase
    .from("follows")
    .select(
      `
      follower_id,
      profiles:follower_id (id, username, display_name, avatar_url)
    `,
    )
    .eq("following_id", profile.id)

  const followers = followersData?.map((f: any) => f.profiles) || []

  // Get current user's following list to check follow status
  const { data: currentUserFollowing } = await supabase
    .from("follows")
    .select("following_id")
    .eq("follower_id", user.id)

  const followingIds = new Set(currentUserFollowing?.map((f) => f.following_id) || [])

  return (
    <div className="container max-w-2xl mx-auto p-4">
      <Card>
        <CardHeader>
          <CardTitle>Seguidores de {username}</CardTitle>
        </CardHeader>
        <CardContent>
          {followers.length > 0 ? (
            <div className="space-y-4">
              {followers.map((follower: any) => (
                <div key={follower.id} className="flex items-center justify-between">
                  <Link href={`/profile/${follower.username}`} className="flex items-center gap-3 flex-1">
                    <Avatar className="h-12 w-12">
                      <AvatarImage src={follower.avatar_url || undefined} alt={follower.username} />
                      <AvatarFallback>{(follower.display_name || follower.username)[0].toUpperCase()}</AvatarFallback>
                    </Avatar>
                    <div>
                      <p className="font-semibold">{follower.username}</p>
                      {follower.display_name && (
                        <p className="text-sm text-muted-foreground">{follower.display_name}</p>
                      )}
                    </div>
                  </Link>
                  {follower.id !== user.id && (
                    <FollowButton userId={follower.id} initialIsFollowing={followingIds.has(follower.id)} />
                  )}
                </div>
              ))}
            </div>
          ) : (
            <p className="text-center text-muted-foreground py-8">Nenhum seguidor ainda</p>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
