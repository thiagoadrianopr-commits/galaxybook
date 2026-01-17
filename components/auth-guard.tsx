"use client"

import type React from "react"
import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { createClient } from "@/lib/supabase/client"
import { Navigation } from "@/components/navigation"
import { AuthProvider } from "@/lib/auth-context"
import type { Profile } from "@/lib/types"
import type { User } from "@supabase/supabase-js"
import { Loader2 } from "lucide-react"

export function AuthGuard({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const router = useRouter()

  useEffect(() => {
    const checkAuth = async () => {
      const supabase = createClient()

      try {
        const {
          data: { user: authUser },
          error: authError,
        } = await supabase.auth.getUser()

        if (authError || !authUser) {
          router.push("/auth/login")
          return
        }

        setUser(authUser)

        // Buscar perfil
        const { data: profileData } = await supabase.from("profiles").select("*").eq("id", authUser.id).maybeSingle()

        if (profileData) {
          setProfile(profileData)
        } else {
          // Criar perfil se não existir
          const username = `user_${authUser.id.substring(0, 8)}`
          const displayName = authUser.user_metadata?.display_name || authUser.email || username

          const { data: newProfile } = await supabase
            .from("profiles")
            .insert({
              id: authUser.id,
              username,
              display_name: displayName,
            })
            .select()
            .maybeSingle()

          if (newProfile) {
            setProfile(newProfile)
          } else {
            router.push("/auth/login")
            return
          }
        }
      } catch (error) {
        console.error("Auth error:", error)
        router.push("/auth/login")
        return
      } finally {
        setIsLoading(false)
      }
    }

    checkAuth()

    // Escutar mudanças de autenticação
    const supabase = createClient()
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (event, session) => {
      if (event === "SIGNED_OUT" || !session) {
        router.push("/auth/login")
      }
    })

    return () => {
      subscription.unsubscribe()
    }
  }, [router])

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center galaxy-gradient">
        <div className="flex flex-col items-center gap-4">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
          <p className="text-muted-foreground">Carregando...</p>
        </div>
      </div>
    )
  }

  if (!user || !profile) {
    return null
  }

  return (
    <AuthProvider initialUser={user}>
      <div className="min-h-screen">
        <Navigation profile={profile} />
        <main className="md:pl-64 pb-16 md:pb-0">{children}</main>
      </div>
    </AuthProvider>
  )
}
