"use client"

import type React from "react"

import { useEffect, useState } from "react"
import { createClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { useRouter } from "next/navigation"
import { useToast } from "@/hooks/use-toast"
import { Camera, Loader2, LogOut, CheckCircle, XCircle } from "lucide-react"
import type { Profile } from "@/lib/types"

export default function EditProfilePage() {
  const [profile, setProfile] = useState<Profile | null>(null)
  const [username, setUsername] = useState("")
  const [usernameAvailable, setUsernameAvailable] = useState<boolean | null>(null)
  const [checkingUsername, setCheckingUsername] = useState(false)
  const [displayName, setDisplayName] = useState("")
  const [bio, setBio] = useState("")
  const [avatarUrl, setAvatarUrl] = useState("")
  const [isLoading, setIsLoading] = useState(true)
  const [isSaving, setIsSaving] = useState(false)
  const [isUploading, setIsUploading] = useState(false)
  const router = useRouter()
  const { toast } = useToast()
  const supabase = createClient()

  useEffect(() => {
    loadProfile()
  }, [])

  useEffect(() => {
    if (!profile || username === profile.username) {
      setUsernameAvailable(null)
      return
    }

    const checkUsername = async () => {
      if (username.length < 3) {
        setUsernameAvailable(false)
        return
      }

      const usernameRegex = /^[a-zA-Z0-9_]+$/
      if (!usernameRegex.test(username)) {
        setUsernameAvailable(false)
        return
      }

      setCheckingUsername(true)
      try {
        const { data, error } = await supabase.from("profiles").select("id").eq("username", username).maybeSingle()

        if (error) throw error
        setUsernameAvailable(data === null)
      } catch (error) {
        console.error("Error checking username:", error)
        setUsernameAvailable(null)
      } finally {
        setCheckingUsername(false)
      }
    }

    const debounce = setTimeout(checkUsername, 500)
    return () => clearTimeout(debounce)
  }, [username, profile])

  async function loadProfile() {
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (!user) {
        router.push("/auth/login")
        return
      }

      const { data, error } = await supabase.from("profiles").select("*").eq("id", user.id).single()

      if (error) throw error

      setProfile(data)
      setUsername(data.username || "")
      setDisplayName(data.display_name || "")
      setBio(data.bio || "")
      setAvatarUrl(data.avatar_url || "")
    } catch (error) {
      console.error("Error loading profile:", error)
      toast({
        title: "Erro",
        description: "Não foi possível carregar o perfil",
        variant: "destructive",
      })
    } finally {
      setIsLoading(false)
    }
  }

  async function handleAvatarUpload(e: React.ChangeEvent<HTMLInputElement>) {
    try {
      if (!e.target.files || e.target.files.length === 0) return
      if (!profile) return

      setIsUploading(true)
      const file = e.target.files[0]

      if (!file.type.startsWith("image/")) {
        toast({
          title: "Erro",
          description: "Por favor, selecione uma imagem",
          variant: "destructive",
        })
        return
      }

      if (file.size > 5 * 1024 * 1024) {
        toast({
          title: "Erro",
          description: "A imagem deve ter no máximo 5MB",
          variant: "destructive",
        })
        return
      }

      const fileExt = file.name.split(".").pop()
      const fileName = `${profile.id}/${Date.now()}.${fileExt}`

      const { error: uploadError } = await supabase.storage.from("avatars").upload(fileName, file, {
        upsert: true,
      })

      if (uploadError) throw uploadError

      const {
        data: { publicUrl },
      } = supabase.storage.from("avatars").getPublicUrl(fileName)

      setAvatarUrl(publicUrl)

      toast({
        title: "Sucesso",
        description: "Foto atualizada",
      })
    } catch (error) {
      console.error("Error uploading avatar:", error)
      toast({
        title: "Erro",
        description: "Não foi possível fazer upload da foto",
        variant: "destructive",
      })
    } finally {
      setIsUploading(false)
    }
  }

  async function handleSave() {
    try {
      if (!profile) return

      if (username !== profile.username) {
        if (username.length < 3 || username.length > 30) {
          toast({
            title: "Erro",
            description: "O nome de usuário deve ter entre 3 e 30 caracteres",
            variant: "destructive",
          })
          return
        }

        const usernameRegex = /^[a-zA-Z0-9_]+$/
        if (!usernameRegex.test(username)) {
          toast({
            title: "Erro",
            description: "O nome de usuário só pode conter letras, números e underscore",
            variant: "destructive",
          })
          return
        }

        if (usernameAvailable === false) {
          toast({
            title: "Erro",
            description: "Este nome de usuário já está em uso",
            variant: "destructive",
          })
          return
        }
      }

      setIsSaving(true)

      const { error } = await supabase
        .from("profiles")
        .update({
          username: username,
          display_name: displayName,
          bio: bio,
          avatar_url: avatarUrl,
        })
        .eq("id", profile.id)

      if (error) throw error

      toast({
        title: "Sucesso",
        description: "Perfil atualizado com sucesso",
      })

      router.push(`/profile/${username}`)
      router.refresh()
    } catch (error: any) {
      console.error("Error updating profile:", error)
      if (error?.code === "23505") {
        toast({
          title: "Erro",
          description: "Este nome de usuário já está em uso",
          variant: "destructive",
        })
      } else {
        toast({
          title: "Erro",
          description: "Não foi possível atualizar o perfil",
          variant: "destructive",
        })
      }
    } finally {
      setIsSaving(false)
    }
  }

  async function handleLogout() {
    await supabase.auth.signOut()
    router.push("/auth/login")
    router.refresh()
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[50vh]">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    )
  }

  if (!profile) {
    return null
  }

  return (
    <div className="container max-w-2xl mx-auto p-4">
      <Card>
        <CardHeader>
          <CardTitle>Editar perfil</CardTitle>
          <CardDescription>Atualize suas informações de perfil</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* Avatar */}
          <div className="flex items-center gap-4">
            <Avatar className="h-24 w-24">
              <AvatarImage src={avatarUrl || undefined} alt={username} />
              <AvatarFallback className="text-2xl">{(displayName || username)[0].toUpperCase()}</AvatarFallback>
            </Avatar>
            <div>
              <Label htmlFor="avatar-upload">
                <Button variant="secondary" disabled={isUploading} asChild>
                  <span className="cursor-pointer">
                    {isUploading ? (
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    ) : (
                      <Camera className="h-4 w-4 mr-2" />
                    )}
                    Alterar foto
                  </span>
                </Button>
              </Label>
              <input
                id="avatar-upload"
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handleAvatarUpload}
                disabled={isUploading}
              />
            </div>
          </div>

          {/* Username */}
          <div className="space-y-2">
            <Label htmlFor="username">Nome de usuário</Label>
            <div className="relative">
              <Input
                id="username"
                value={username}
                onChange={(e) => setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ""))}
                placeholder="seu_username"
                maxLength={30}
                className="pr-10"
              />
              {checkingUsername && (
                <Loader2 className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 animate-spin text-muted-foreground" />
              )}
              {!checkingUsername && username !== profile.username && usernameAvailable === true && (
                <CheckCircle className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-green-500" />
              )}
              {!checkingUsername && username !== profile.username && usernameAvailable === false && (
                <XCircle className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-destructive" />
              )}
            </div>
            <p className="text-xs text-muted-foreground">
              {username.length < 3
                ? "Mínimo de 3 caracteres"
                : usernameAvailable === false && username !== profile.username
                  ? "Este nome de usuário já está em uso ou é inválido"
                  : "Apenas letras, números e underscore (_)"}
            </p>
          </div>

          {/* Display name */}
          <div className="space-y-2">
            <Label htmlFor="display-name">Nome de exibição</Label>
            <Input
              id="display-name"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="Seu nome"
            />
          </div>

          {/* Bio */}
          <div className="space-y-2">
            <Label htmlFor="bio">Bio</Label>
            <Textarea
              id="bio"
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="Conte um pouco sobre você"
              rows={4}
              maxLength={150}
            />
            <p className="text-xs text-muted-foreground">{bio.length}/150 caracteres</p>
          </div>

          {/* Actions */}
          <div className="flex flex-col gap-2">
            <Button
              onClick={handleSave}
              disabled={isSaving || (username !== profile.username && usernameAvailable === false)}
              className="w-full"
            >
              {isSaving ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : null}
              Salvar alterações
            </Button>
            <Button onClick={handleLogout} variant="outline" className="w-full bg-transparent">
              <LogOut className="h-4 w-4 mr-2" />
              Sair
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
