"use client"

import { useEffect, useState } from "react"
import { createClient } from "@/lib/supabase/client"
import { useRouter, useParams } from "next/navigation"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import { X, ChevronLeft, ChevronRight, Trash2 } from "lucide-react"
import { formatDistanceToNow } from "date-fns"
import { ptBR } from "date-fns/locale"
import type { Story, Profile } from "@/lib/types"

export default function StoriesPage() {
  const params = useParams()
  const userId = params?.userId as string | undefined
  const [stories, setStories] = useState<Story[]>([])
  const [profile, setProfile] = useState<Profile | null>(null)
  const [currentIndex, setCurrentIndex] = useState(0)
  const [progress, setProgress] = useState(0)
  const [loading, setLoading] = useState(true)
  const [currentUserId, setCurrentUserId] = useState<string | null>(null)
  const [isDeleting, setIsDeleting] = useState(false)
  const router = useRouter()
  const supabase = createClient()

  useEffect(() => {
    if (!userId || userId === "undefined") {
      router.push("/feed")
      return
    }
    loadStories()
  }, [userId])

  useEffect(() => {
    if (stories.length === 0) return

    const interval = setInterval(() => {
      setProgress((prev) => {
        if (prev >= 100) {
          handleNext()
          return 0
        }
        return prev + 2
      })
    }, 100)

    return () => clearInterval(interval)
  }, [currentIndex, stories])

  useEffect(() => {
    if (stories.length > 0 && currentIndex < stories.length) {
      markAsViewed(stories[currentIndex].id)
    }
  }, [currentIndex, stories])

  async function loadStories() {
    if (!userId || userId === "undefined") {
      router.push("/feed")
      return
    }

    try {
      setLoading(true)
      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (!user) {
        router.push("/feed")
        return
      }

      setCurrentUserId(user.id)

      const { data: profileData } = await supabase.from("profiles").select("*").eq("id", userId).maybeSingle()

      if (!profileData) {
        router.push("/feed")
        return
      }

      setProfile(profileData)

      const { data: storiesData } = await supabase
        .from("stories")
        .select("*")
        .eq("user_id", userId)
        .gt("expires_at", new Date().toISOString())
        .order("created_at", { ascending: true })

      if (!storiesData || storiesData.length === 0) {
        router.push("/feed")
        return
      }

      setStories(storiesData)
    } catch (error) {
      console.error("Error loading stories:", error)
      router.push("/feed")
    } finally {
      setLoading(false)
    }
  }

  async function markAsViewed(storyId: string) {
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (!user) return

      await supabase.from("story_views").insert({
        story_id: storyId,
        user_id: user.id,
      })
    } catch (error) {
      console.log("Story view already recorded")
    }
  }

  async function handleDeleteStory() {
    if (!currentUserId || stories.length === 0) return

    const currentStory = stories[currentIndex]
    if (currentStory.user_id !== currentUserId) return

    try {
      setIsDeleting(true)

      // Deletar do storage se houver imagem
      if (currentStory.image_url) {
        const urlParts = currentStory.image_url.split("/")
        const filePath = urlParts.slice(-2).join("/")
        await supabase.storage.from("stories").remove([filePath])
      }

      // Deletar do banco
      const { error } = await supabase.from("stories").delete().eq("id", currentStory.id)

      if (error) throw error

      // Atualizar lista de stories
      const newStories = stories.filter((s) => s.id !== currentStory.id)

      if (newStories.length === 0) {
        router.push("/feed")
        return
      }

      setStories(newStories)
      if (currentIndex >= newStories.length) {
        setCurrentIndex(newStories.length - 1)
      }
      setProgress(0)
    } catch (error) {
      console.error("Error deleting story:", error)
    } finally {
      setIsDeleting(false)
    }
  }

  const handleNext = () => {
    if (currentIndex < stories.length - 1) {
      setCurrentIndex((prev) => prev + 1)
      setProgress(0)
    } else {
      router.push("/feed")
    }
  }

  const handlePrevious = () => {
    if (currentIndex > 0) {
      setCurrentIndex((prev) => prev - 1)
      setProgress(0)
    }
  }

  const handleClose = () => {
    router.push("/feed")
  }

  if (loading || !userId || !profile || stories.length === 0) {
    return (
      <div className="fixed inset-0 z-50 bg-black flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-white"></div>
      </div>
    )
  }

  const currentStory = stories[currentIndex]
  const isOwnStory = currentUserId === currentStory.user_id

  return (
    <div className="fixed inset-0 z-50 bg-black">
      {/* Progress bars */}
      <div className="absolute top-0 left-0 right-0 z-10 flex gap-1 p-2">
        {stories.map((_, index) => (
          <div key={index} className="flex-1 h-1 bg-white/30 rounded-full overflow-hidden">
            <div
              className="h-full bg-white transition-all duration-100"
              style={{
                width: index < currentIndex ? "100%" : index === currentIndex ? `${progress}%` : "0%",
              }}
            />
          </div>
        ))}
      </div>

      {/* Header */}
      <div className="absolute top-4 left-0 right-0 z-10 flex items-center justify-between px-4 mt-4">
        <div className="flex items-center gap-3">
          <Avatar className="h-10 w-10 ring-2 ring-white">
            <AvatarImage src={profile.avatar_url || undefined} alt={profile.username} />
            <AvatarFallback className="text-white bg-primary">
              {(profile.display_name || profile.username)[0].toUpperCase()}
            </AvatarFallback>
          </Avatar>
          <div>
            <p className="font-semibold text-white">{profile.username}</p>
            <p className="text-xs text-white/80">
              {formatDistanceToNow(new Date(currentStory.created_at), { addSuffix: true, locale: ptBR })}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {isOwnStory && (
            <Button
              variant="ghost"
              size="icon"
              onClick={handleDeleteStory}
              disabled={isDeleting}
              className="text-white hover:bg-red-500/20 hover:text-red-400"
            >
              <Trash2 className="h-5 w-5" />
            </Button>
          )}
          <Button variant="ghost" size="icon" onClick={handleClose} className="text-white hover:bg-white/20">
            <X className="h-6 w-6" />
          </Button>
        </div>
      </div>

      {/* Story image */}
      <div className="relative w-full h-full flex items-center justify-center">
        <img
          src={currentStory.image_url || "/placeholder.svg"}
          alt="Story"
          className="max-w-full max-h-full object-contain"
        />
      </div>

      {/* Navigation */}
      <div className="absolute inset-0 flex">
        <button onClick={handlePrevious} className="flex-1" disabled={currentIndex === 0} />
        <button onClick={handleNext} className="flex-1" disabled={currentIndex === stories.length - 1} />
      </div>

      {/* Navigation arrows */}
      {currentIndex > 0 && (
        <Button
          variant="ghost"
          size="icon"
          onClick={handlePrevious}
          className="absolute left-4 top-1/2 -translate-y-1/2 text-white hover:bg-white/20"
        >
          <ChevronLeft className="h-8 w-8" />
        </Button>
      )}
      {currentIndex < stories.length - 1 && (
        <Button
          variant="ghost"
          size="icon"
          onClick={handleNext}
          className="absolute right-4 top-1/2 -translate-y-1/2 text-white hover:bg-white/20"
        >
          <ChevronRight className="h-8 w-8" />
        </Button>
      )}
    </div>
  )
}
