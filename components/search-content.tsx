"use client"

import { useState } from "react"
import { createClient } from "@/lib/supabase/client"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Search, MessageCircle, UserPlus } from "lucide-react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import type { Profile } from "@/lib/types"

export function SearchContent() {
  const [query, setQuery] = useState("")
  const [results, setResults] = useState<(Profile & { is_following?: boolean })[]>([])
  const [isSearching, setIsSearching] = useState(false)
  const [currentUserId, setCurrentUserId] = useState<string | null>(null)
  const router = useRouter()
  const supabase = createClient()

  async function handleSearch(searchQuery: string) {
    setQuery(searchQuery)

    if (!searchQuery.trim()) {
      setResults([])
      return
    }

    setIsSearching(true)
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (user) {
        setCurrentUserId(user.id)
      }

      const { data: users, error } = await supabase
        .from("profiles")
        .select("*")
        .or(`username.ilike.%${searchQuery}%,display_name.ilike.%${searchQuery}%`)
        .limit(20)

      if (error) throw error

      if (user && users) {
        const { data: follows } = await supabase
          .from("follows")
          .select("following_id")
          .eq("follower_id", user.id)
          .in(
            "following_id",
            users.map((u) => u.id),
          )

        const followingIds = new Set(follows?.map((f) => f.following_id) || [])

        const usersWithFollowStatus = users.map((u) => ({
          ...u,
          is_following: followingIds.has(u.id),
        }))

        setResults(usersWithFollowStatus)
      } else {
        setResults(users || [])
      }
    } catch (error) {
      console.error("Error searching:", error)
    } finally {
      setIsSearching(false)
    }
  }

  async function toggleFollow(userId: string, isFollowing: boolean) {
    if (!currentUserId) return

    try {
      if (isFollowing) {
        await supabase.from("follows").delete().eq("follower_id", currentUserId).eq("following_id", userId)
      } else {
        await supabase.from("follows").insert({
          follower_id: currentUserId,
          following_id: userId,
        })
      }

      setResults((prev) => prev.map((u) => (u.id === userId ? { ...u, is_following: !isFollowing } : u)))
    } catch (error) {
      console.error("Error toggling follow:", error)
    }
  }

  async function startConversation(userId: string) {
    if (!currentUserId) return

    try {
      const { data, error } = await supabase.rpc("get_or_create_conversation", {
        user1_param: currentUserId,
        user2_param: userId,
      })

      if (error) throw error
      router.push(`/messages/${data}`)
    } catch (error) {
      console.error("Error starting conversation:", error)
    }
  }

  return (
    <div className="container max-w-2xl mx-auto p-4">
      <div className="sticky top-0 z-10 bg-background pb-4">
        <h1 className="text-xl font-bold mb-4">Buscar Amigos</h1>
        <div className="relative">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Buscar por nome ou @usuário..."
            value={query}
            onChange={(e) => handleSearch(e.target.value)}
            className="pl-9"
            autoFocus
          />
        </div>
      </div>

      <div className="space-y-2">
        {isSearching ? (
          <div className="py-8 text-center text-muted-foreground">Buscando...</div>
        ) : query && results.length === 0 ? (
          <div className="py-8 text-center text-muted-foreground">Nenhum usuário encontrado para "{query}"</div>
        ) : !query ? (
          <div className="py-8 text-center text-muted-foreground">Digite um nome ou @usuário para buscar</div>
        ) : (
          results.map((user) => (
            <div key={user.id} className="flex items-center gap-3 p-3 rounded-lg hover:bg-accent transition-colors">
              <Link href={`/profile/${user.username}`} className="flex items-center gap-3 flex-1">
                <Avatar className="h-12 w-12">
                  <AvatarImage src={user.avatar_url || undefined} />
                  <AvatarFallback>{(user.display_name || user.username)[0].toUpperCase()}</AvatarFallback>
                </Avatar>
                <div className="flex-1 min-w-0">
                  <p className="font-medium truncate">{user.display_name || user.username}</p>
                  <p className="text-sm text-muted-foreground truncate">@{user.username}</p>
                </div>
              </Link>

              {user.id !== currentUserId && (
                <div className="flex gap-2">
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => startConversation(user.id)}
                    title="Enviar mensagem"
                  >
                    <MessageCircle className="h-5 w-5" />
                  </Button>
                  <Button
                    variant={user.is_following ? "outline" : "default"}
                    size="sm"
                    onClick={() => toggleFollow(user.id, user.is_following || false)}
                  >
                    {user.is_following ? (
                      "Seguindo"
                    ) : (
                      <>
                        <UserPlus className="h-4 w-4 mr-1" />
                        Seguir
                      </>
                    )}
                  </Button>
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  )
}
