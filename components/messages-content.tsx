"use client"

import { useEffect, useState } from "react"
import { createClient } from "@/lib/supabase/client"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Search, MessageCirclePlus, ArrowLeft } from "lucide-react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import type { Profile, Conversation } from "@/lib/types"

export function MessagesContent() {
  const [conversations, setConversations] = useState<Conversation[]>([])
  const [searchQuery, setSearchQuery] = useState("")
  const [searchResults, setSearchResults] = useState<Profile[]>([])
  const [isSearching, setIsSearching] = useState(false)
  const [showSearch, setShowSearch] = useState(false)
  const [currentUserId, setCurrentUserId] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const router = useRouter()
  const supabase = createClient()

  useEffect(() => {
    loadConversations()
  }, [])

  async function loadConversations() {
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (!user) return

      setCurrentUserId(user.id)

      const { data: convs, error } = await supabase
        .from("conversations")
        .select("*")
        .or(`user1_id.eq.${user.id},user2_id.eq.${user.id}`)
        .order("updated_at", { ascending: false })

      if (error) throw error

      const conversationsWithDetails = await Promise.all(
        (convs || []).map(async (conv) => {
          const otherUserId = conv.user1_id === user.id ? conv.user2_id : conv.user1_id

          const { data: otherUser } = await supabase.from("profiles").select("*").eq("id", otherUserId).single()

          const { data: lastMsg } = await supabase
            .from("messages")
            .select("*")
            .eq("conversation_id", conv.id)
            .order("created_at", { ascending: false })
            .limit(1)
            .single()

          const { count } = await supabase
            .from("messages")
            .select("*", { count: "exact", head: true })
            .eq("conversation_id", conv.id)
            .eq("read", false)
            .neq("sender_id", user.id)

          return {
            ...conv,
            other_user: otherUser,
            last_message: lastMsg,
            unread_count: count || 0,
          }
        }),
      )

      setConversations(conversationsWithDetails)
    } catch (error) {
      console.error("Error loading conversations:", error)
    } finally {
      setLoading(false)
    }
  }

  async function searchUsers(query: string) {
    if (!query.trim()) {
      setSearchResults([])
      return
    }

    setIsSearching(true)
    try {
      const { data, error } = await supabase
        .from("profiles")
        .select("*")
        .neq("id", currentUserId)
        .ilike("username", `%${query}%`)
        .ilike("display_name", `%${query}%`)
        .limit(10)

      if (error) throw error
      setSearchResults(data || [])
    } catch (error) {
      console.error("Error searching users:", error)
    } finally {
      setIsSearching(false)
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

  function formatTime(dateString: string) {
    const date = new Date(dateString)
    const now = new Date()
    const diff = now.getTime() - date.getTime()
    const days = Math.floor(diff / (1000 * 60 * 60 * 24))

    if (days === 0) {
      return date.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })
    } else if (days === 1) {
      return "Ontem"
    } else if (days < 7) {
      return date.toLocaleDateString("pt-BR", { weekday: "short" })
    } else {
      return date.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" })
    }
  }

  return (
    <div className="container max-w-2xl mx-auto">
      <div className="sticky top-0 z-10 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 border-b p-4">
        <div className="flex items-center justify-between mb-4">
          <h1 className="text-xl font-bold">Mensagens</h1>
          <Button variant="ghost" size="icon" onClick={() => setShowSearch(!showSearch)}>
            {showSearch ? <ArrowLeft className="h-5 w-5" /> : <MessageCirclePlus className="h-5 w-5" />}
          </Button>
        </div>

        {showSearch && (
          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Buscar usuários..."
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value)
                searchUsers(e.target.value)
              }}
              className="pl-9"
              autoFocus
            />
          </div>
        )}
      </div>

      {showSearch && searchQuery && (
        <div className="border-b">
          {isSearching ? (
            <div className="p-4 text-center text-muted-foreground">Buscando...</div>
          ) : searchResults.length === 0 ? (
            <div className="p-4 text-center text-muted-foreground">Nenhum usuário encontrado</div>
          ) : (
            <div className="divide-y">
              {searchResults.map((user) => (
                <button
                  key={user.id}
                  onClick={() => startConversation(user.id)}
                  className="w-full p-4 flex items-center gap-3 hover:bg-accent transition-colors text-left"
                >
                  <Avatar>
                    <AvatarImage src={user.avatar_url || undefined} />
                    <AvatarFallback>{(user.display_name || user.username)[0].toUpperCase()}</AvatarFallback>
                  </Avatar>
                  <div>
                    <p className="font-medium">{user.display_name || user.username}</p>
                    <p className="text-sm text-muted-foreground">@{user.username}</p>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {!showSearch && (
        <div className="divide-y">
          {loading ? (
            <div className="p-8 text-center text-muted-foreground">Carregando conversas...</div>
          ) : conversations.length === 0 ? (
            <div className="p-8 text-center">
              <MessageCirclePlus className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
              <p className="text-muted-foreground mb-4">Nenhuma conversa ainda</p>
              <Button onClick={() => setShowSearch(true)}>Iniciar conversa</Button>
            </div>
          ) : (
            conversations.map((conv) => (
              <Link key={conv.id} href={`/messages/${conv.id}`} className="block p-4 hover:bg-accent transition-colors">
                <div className="flex items-center gap-3">
                  <div className="relative">
                    <Avatar>
                      <AvatarImage src={conv.other_user?.avatar_url || undefined} />
                      <AvatarFallback>
                        {(conv.other_user?.display_name || conv.other_user?.username || "U")[0].toUpperCase()}
                      </AvatarFallback>
                    </Avatar>
                    {conv.unread_count && conv.unread_count > 0 && (
                      <span className="absolute -top-1 -right-1 h-5 w-5 rounded-full bg-primary text-primary-foreground text-xs flex items-center justify-center">
                        {conv.unread_count > 9 ? "9+" : conv.unread_count}
                      </span>
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between">
                      <p className="font-medium truncate">
                        {conv.other_user?.display_name || conv.other_user?.username}
                      </p>
                      {conv.last_message && (
                        <span className="text-xs text-muted-foreground">
                          {formatTime(conv.last_message.created_at)}
                        </span>
                      )}
                    </div>
                    <p
                      className={`text-sm truncate ${conv.unread_count && conv.unread_count > 0 ? "font-medium text-foreground" : "text-muted-foreground"}`}
                    >
                      {conv.last_message
                        ? conv.last_message.sender_id === currentUserId
                          ? `Você: ${conv.last_message.content}`
                          : conv.last_message.content
                        : "Nenhuma mensagem ainda"}
                    </p>
                  </div>
                </div>
              </Link>
            ))
          )}
        </div>
      )}
    </div>
  )
}
