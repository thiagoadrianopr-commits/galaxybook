"use client"

import type React from "react"

import { useEffect, useState, useRef, useCallback } from "react"
import { useParams, useRouter } from "next/navigation"
import { createClient } from "@/lib/supabase/client"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { ArrowLeft, Send, Pencil, Trash2, X, Check } from "lucide-react"
import Link from "next/link"
import type { Profile, Message } from "@/lib/types"

export default function ChatPage() {
  const params = useParams()
  const router = useRouter()
  const conversationId = params?.conversationId as string | undefined

  const [messages, setMessages] = useState<Message[]>([])
  const [newMessage, setNewMessage] = useState("")
  const [otherUser, setOtherUser] = useState<Profile | null>(null)
  const [currentUserId, setCurrentUserId] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [sending, setSending] = useState(false)
  const [selectedMessageId, setSelectedMessageId] = useState<string | null>(null)
  const [editingMessageId, setEditingMessageId] = useState<string | null>(null)
  const [editContent, setEditContent] = useState("")
  const longPressTimerRef = useRef<NodeJS.Timeout | null>(null)
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const supabase = createClient()

  const currentUserIdRef = useRef<string | null>(null)

  useEffect(() => {
    currentUserIdRef.current = currentUserId
  }, [currentUserId])

  const scrollToBottom = useCallback(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" })
  }, [])

  const markAsRead = useCallback(
    async (messageId: string) => {
      await supabase.from("messages").update({ read: true }).eq("id", messageId)
    },
    [supabase],
  )

  const reloadMessages = useCallback(async () => {
    if (!conversationId) return

    try {
      const { data: msgs } = await supabase
        .from("messages")
        .select("*")
        .eq("conversation_id", conversationId)
        .order("created_at", { ascending: true })

      if (msgs) {
        setMessages(msgs)
        setTimeout(scrollToBottom, 100)
      }
    } catch (error) {
      console.error("Error reloading messages:", error)
    }
  }, [conversationId, supabase, scrollToBottom])

  const handleLongPressStart = (messageId: string, isOwn: boolean) => {
    if (!isOwn) return

    longPressTimerRef.current = setTimeout(() => {
      setSelectedMessageId(messageId)
    }, 800)
  }

  const handleLongPressEnd = () => {
    if (longPressTimerRef.current) {
      clearTimeout(longPressTimerRef.current)
      longPressTimerRef.current = null
    }
  }

  const handleDeleteMessage = async (messageId: string) => {
    try {
      const { error } = await supabase.from("messages").delete().eq("id", messageId).eq("sender_id", currentUserId)

      if (error) throw error

      setMessages((prev) => prev.filter((m) => m.id !== messageId))
      setSelectedMessageId(null)
    } catch (error) {
      console.error("Error deleting message:", error)
    }
  }

  const handleStartEdit = (message: Message) => {
    setEditingMessageId(message.id)
    setEditContent(message.content)
    setSelectedMessageId(null)
  }

  const handleCancelEdit = () => {
    setEditingMessageId(null)
    setEditContent("")
  }

  const handleSaveEdit = async () => {
    if (!editingMessageId || !editContent.trim()) return

    try {
      const { error } = await supabase
        .from("messages")
        .update({ content: editContent.trim() })
        .eq("id", editingMessageId)
        .eq("sender_id", currentUserId)

      if (error) throw error

      setMessages((prev) => prev.map((m) => (m.id === editingMessageId ? { ...m, content: editContent.trim() } : m)))
      setEditingMessageId(null)
      setEditContent("")
    } catch (error) {
      console.error("Error editing message:", error)
    }
  }

  const closeMenu = () => {
    setSelectedMessageId(null)
  }

  useEffect(() => {
    if (!conversationId || conversationId === "undefined") {
      setLoading(false)
      return
    }

    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
    if (!uuidRegex.test(conversationId)) {
      router.push("/messages")
      return
    }

    loadChat()
  }, [conversationId])

  useEffect(() => {
    if (!conversationId || !currentUserId) return

    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
    if (!uuidRegex.test(conversationId)) return

    const channel = supabase
      .channel(`messages:${conversationId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "messages",
          filter: `conversation_id=eq.${conversationId}`,
        },
        (payload) => {
          if (payload.eventType === "INSERT") {
            const newMsg = payload.new as Message
            setMessages((prev) => {
              if (prev.some((m) => m.id === newMsg.id)) {
                return prev
              }
              return [...prev, newMsg]
            })

            if (newMsg.sender_id !== currentUserIdRef.current) {
              markAsRead(newMsg.id)
            }
          } else if (payload.eventType === "DELETE") {
            const deletedMsg = payload.old as Message
            setMessages((prev) => prev.filter((m) => m.id !== deletedMsg.id))
          } else if (payload.eventType === "UPDATE") {
            const updatedMsg = payload.new as Message
            setMessages((prev) => prev.map((m) => (m.id === updatedMsg.id ? updatedMsg : m)))
          }
        },
      )
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [conversationId, currentUserId, supabase, markAsRead])

  useEffect(() => {
    scrollToBottom()
  }, [messages, scrollToBottom])

  async function loadChat() {
    if (!conversationId || conversationId === "undefined") {
      setLoading(false)
      return
    }

    try {
      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (!user) {
        router.push("/auth/login")
        return
      }

      setCurrentUserId(user.id)

      const { data: conv, error: convError } = await supabase
        .from("conversations")
        .select("*")
        .eq("id", conversationId)
        .maybeSingle()

      if (convError || !conv) {
        router.push("/messages")
        return
      }

      if (conv.user1_id !== user.id && conv.user2_id !== user.id) {
        router.push("/messages")
        return
      }

      const otherUserId = conv.user1_id === user.id ? conv.user2_id : conv.user1_id
      const { data: otherUserData } = await supabase.from("profiles").select("*").eq("id", otherUserId).maybeSingle()

      setOtherUser(otherUserData)

      const { data: msgs, error: msgsError } = await supabase
        .from("messages")
        .select("*")
        .eq("conversation_id", conversationId)
        .order("created_at", { ascending: true })

      if (msgsError) throw msgsError
      setMessages(msgs || [])

      await supabase
        .from("messages")
        .update({ read: true })
        .eq("conversation_id", conversationId)
        .neq("sender_id", user.id)
        .eq("read", false)
    } catch (error) {
      console.error("Error loading chat:", error)
    } finally {
      setLoading(false)
    }
  }

  async function sendMessage(e: React.FormEvent) {
    e.preventDefault()

    if (!newMessage.trim() || !currentUserId || sending) return

    setSending(true)
    try {
      const { error } = await supabase.from("messages").insert({
        conversation_id: conversationId,
        sender_id: currentUserId,
        content: newMessage.trim(),
      })

      if (error) throw error
      setNewMessage("")

      await reloadMessages()
    } catch (error) {
      console.error("Error sending message:", error)
    } finally {
      setSending(false)
    }
  }

  function formatTime(dateString: string) {
    return new Date(dateString).toLocaleTimeString("pt-BR", {
      hour: "2-digit",
      minute: "2-digit",
    })
  }

  function formatDateHeader(dateString: string) {
    const date = new Date(dateString)
    const today = new Date()
    const yesterday = new Date(today)
    yesterday.setDate(yesterday.getDate() - 1)

    if (date.toDateString() === today.toDateString()) {
      return "Hoje"
    } else if (date.toDateString() === yesterday.toDateString()) {
      return "Ontem"
    } else {
      return date.toLocaleDateString("pt-BR", {
        day: "2-digit",
        month: "long",
        year: "numeric",
      })
    }
  }

  function getMessagesWithDateHeaders() {
    const result: { type: "date" | "message"; data: string | Message }[] = []
    let currentDate = ""

    messages.forEach((msg) => {
      const msgDate = new Date(msg.created_at).toDateString()
      if (msgDate !== currentDate) {
        currentDate = msgDate
        result.push({ type: "date", data: msg.created_at })
      }
      result.push({ type: "message", data: msg })
    })

    return result
  }

  if (loading) {
    return (
      <div className="h-screen flex items-center justify-center">
        <p className="text-muted-foreground">Carregando...</p>
      </div>
    )
  }

  return (
    <div className="flex flex-col h-[calc(100vh-80px)] md:h-screen">
      {selectedMessageId && <div className="fixed inset-0 z-40 bg-black/20" onClick={closeMenu} />}

      <div className="sticky top-0 z-10 bg-background border-b p-4">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" asChild>
            <Link href="/messages">
              <ArrowLeft className="h-5 w-5" />
            </Link>
          </Button>
          <Link href={`/profile/${otherUser?.username}`} className="flex items-center gap-3 flex-1">
            <Avatar>
              <AvatarImage src={otherUser?.avatar_url || undefined} />
              <AvatarFallback>
                {(otherUser?.display_name || otherUser?.username || "U")[0].toUpperCase()}
              </AvatarFallback>
            </Avatar>
            <div>
              <p className="font-medium">{otherUser?.display_name || otherUser?.username}</p>
              <p className="text-xs text-muted-foreground">@{otherUser?.username}</p>
            </div>
          </Link>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-4">
        {messages.length === 0 ? (
          <div className="h-full flex items-center justify-center">
            <p className="text-muted-foreground text-center">
              Nenhuma mensagem ainda.
              <br />
              Comece uma conversa!
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {getMessagesWithDateHeaders().map((item, index) => {
              if (item.type === "date") {
                return (
                  <div key={`date-${index}`} className="flex justify-center my-4">
                    <span className="text-xs text-muted-foreground bg-muted px-3 py-1 rounded-full">
                      {formatDateHeader(item.data as string)}
                    </span>
                  </div>
                )
              }

              const msg = item.data as Message
              const isOwn = msg.sender_id === currentUserId
              const isSelected = selectedMessageId === msg.id
              const isEditing = editingMessageId === msg.id

              return (
                <div key={msg.id} className={`flex ${isOwn ? "justify-end" : "justify-start"}`}>
                  <div className="relative max-w-[75%]">
                    {isEditing ? (
                      <div className="flex items-center gap-2">
                        <Input
                          value={editContent}
                          onChange={(e) => setEditContent(e.target.value)}
                          className="min-w-[200px]"
                          autoFocus
                        />
                        <Button size="icon" variant="ghost" onClick={handleSaveEdit}>
                          <Check className="h-4 w-4 text-green-500" />
                        </Button>
                        <Button size="icon" variant="ghost" onClick={handleCancelEdit}>
                          <X className="h-4 w-4 text-red-500" />
                        </Button>
                      </div>
                    ) : (
                      <>
                        <div
                          className={`inline-block rounded-2xl px-4 py-2 cursor-pointer select-none ${
                            isOwn ? "bg-primary text-primary-foreground rounded-br-md" : "bg-muted rounded-bl-md"
                          } ${isSelected ? "ring-2 ring-primary/50" : ""}`}
                          onMouseDown={() => handleLongPressStart(msg.id, isOwn)}
                          onMouseUp={handleLongPressEnd}
                          onMouseLeave={handleLongPressEnd}
                          onTouchStart={() => handleLongPressStart(msg.id, isOwn)}
                          onTouchEnd={handleLongPressEnd}
                        >
                          <p className="break-words whitespace-pre-wrap">{msg.content}</p>
                          <p
                            className={`text-[10px] mt-1 ${isOwn ? "text-primary-foreground/70" : "text-muted-foreground"}`}
                          >
                            {formatTime(msg.created_at)}
                          </p>
                        </div>

                        {isSelected && isOwn && (
                          <div
                            className={`absolute z-50 top-full mt-2 ${isOwn ? "right-0" : "left-0"} bg-popover border rounded-lg shadow-lg overflow-hidden`}
                          >
                            <button
                              className="flex items-center gap-2 w-full px-4 py-2 text-sm hover:bg-muted transition-colors"
                              onClick={() => handleStartEdit(msg)}
                            >
                              <Pencil className="h-4 w-4" />
                              Editar
                            </button>
                            <button
                              className="flex items-center gap-2 w-full px-4 py-2 text-sm text-red-500 hover:bg-red-500/10 transition-colors"
                              onClick={() => handleDeleteMessage(msg.id)}
                            >
                              <Trash2 className="h-4 w-4" />
                              Apagar
                            </button>
                          </div>
                        )}
                      </>
                    )}
                  </div>
                </div>
              )
            })}
            <div ref={messagesEndRef} />
          </div>
        )}
      </div>

      <div className="sticky bottom-0 bg-background border-t p-4">
        <form onSubmit={sendMessage} className="flex items-center gap-2">
          <Input
            value={newMessage}
            onChange={(e) => setNewMessage(e.target.value)}
            placeholder="Digite sua mensagem..."
            className="flex-1"
            disabled={sending}
          />
          <Button type="submit" size="icon" disabled={!newMessage.trim() || sending}>
            <Send className="h-4 w-4" />
          </Button>
        </form>
      </div>
    </div>
  )
}
