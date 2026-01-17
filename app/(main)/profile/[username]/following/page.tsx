import { createClient } from "@/lib/supabase/server"
import { notFound } from "next/navigation"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import Link from "next/link"
import { FollowButton } from "@/components/follow-button"

interface FollowingPageProps {
  params: Promise<{ username: string }>
}

export default async function FollowingPage({ params }: FollowingPageProps) {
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

  // Get following
  const { data: followingData } = await supabase
    .from("follows")
    .select(
      `
      following_id,
      profiles:following_id (id, username, display_name, avatar_url)
    `,
    )
    .eq("follower_id", profile.id)

  const following = followingData?.map((f: any) => f.profiles) || []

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
          <CardTitle>Seguindo - {username}</CardTitle>
        </CardHeader>
        <CardContent>
          {following.length > 0 ? (
            <div className="space-y-4">
              {following.map((followedUser: any) => (
                <div key={followedUser.id} className="flex items-center justify-between">
                  <Link href={`/profile/${followedUser.username}`} className="flex items-center gap-3 flex-1">
                    <Avatar className="h-12 w-12">
                      <AvatarImage src={followedUser.avatar_url || undefined} alt={followedUser.username} />
                      <AvatarFallback>
                        {(followedUser.display_name || followedUser.username)[0].toUpperCase()}
                      </AvatarFallback>
                    </Avatar>
                    <div>
                      <p className="font-semibold">{followedUser.username}</p>
                      {followedUser.display_name && (
                        <p className="text-sm text-muted-foreground">{followedUser.display_name}</p>
                      )}
                    </div>
                  </Link>
                  {followedUser.id !== user.id && (
                    <FollowButton userId={followedUser.id} initialIsFollowing={followingIds.has(followedUser.id)} />
                  )}
                </div>
              ))}
            </div>
          ) : (
            <p className="text-center text-muted-foreground py-8">Não está seguindo ninguém ainda</p>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
