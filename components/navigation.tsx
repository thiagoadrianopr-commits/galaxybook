"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import {
  Home,
  Search,
  PlusSquare,
  MessageCircle,
  User,
  Sparkles,
  Users,
  LogOut,
  Settings,
  MoreHorizontal,
} from "lucide-react"
import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { createClient } from "@/lib/supabase/client"
import type { Profile } from "@/lib/types"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"

interface NavigationProps {
  profile: Profile
}

export function Navigation({ profile }: NavigationProps) {
  const pathname = usePathname()
  const router = useRouter()
  const [loggingOut, setLoggingOut] = useState(false)
  const supabase = createClient()

  const navItems = [
    { href: "/feed", icon: Home, label: "Início" },
    { href: "/explore", icon: Search, label: "Explorar" },
    { href: "/search", icon: Users, label: "Amigos" },
    { href: "/create", icon: PlusSquare, label: "Criar" },
    { href: "/messages", icon: MessageCircle, label: "Mensagens" },
    { href: `/profile/${profile.username}`, icon: User, label: "Perfil" },
  ]

  async function handleLogout() {
    setLoggingOut(true)
    try {
      await supabase.auth.signOut()
      router.push("/auth/login")
    } catch (error) {
      console.error("Error logging out:", error)
    } finally {
      setLoggingOut(false)
    }
  }

  return (
    <>
      {/* Mobile bottom navigation */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-50 bg-card border-t border-border">
        <div className="flex items-center justify-around h-16 px-2">
          {navItems
            .filter((item) => item.href !== "/explore")
            .map((item) => {
              const Icon = item.icon
              const isActive = pathname === item.href || (item.href !== "/feed" && pathname.startsWith(item.href))
              return (
                <Link key={item.href} href={item.href}>
                  <Button variant="ghost" size="icon" className={isActive ? "text-primary" : "text-muted-foreground"}>
                    <Icon className="h-6 w-6" />
                    <span className="sr-only">{item.label}</span>
                  </Button>
                </Link>
              )
            })}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="text-muted-foreground">
                <MoreHorizontal className="h-6 w-6" />
                <span className="sr-only">Mais opções</span>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-48">
              <DropdownMenuItem asChild>
                <Link href="/settings/profile" className="flex items-center gap-2">
                  <Settings className="h-4 w-4" />
                  Configurações
                </Link>
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onClick={handleLogout}
                disabled={loggingOut}
                className="text-destructive focus:text-destructive"
              >
                <LogOut className="h-4 w-4 mr-2" />
                {loggingOut ? "Saindo..." : "Sair"}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </nav>

      {/* Desktop sidebar navigation */}
      <aside className="hidden md:flex md:w-64 md:flex-col md:fixed md:inset-y-0 z-50 bg-card border-r border-border">
        <div className="flex flex-col flex-1 min-h-0">
          {/* Logo */}
          <div className="flex items-center gap-2 px-6 py-6">
            <Sparkles className="h-8 w-8 text-primary" />
            <h1 className="text-2xl font-bold bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent">
              GalaxyBook
            </h1>
          </div>

          {/* Navigation items */}
          <nav className="flex-1 px-3 space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon
              const isActive = pathname === item.href || (item.href !== "/feed" && pathname.startsWith(item.href))
              return (
                <Link key={item.href} href={item.href}>
                  <Button
                    variant={isActive ? "secondary" : "ghost"}
                    className={`w-full justify-start gap-3 ${isActive ? "text-primary" : "text-muted-foreground"}`}
                  >
                    <Icon className="h-5 w-5" />
                    <span>{item.label}</span>
                  </Button>
                </Link>
              )
            })}
          </nav>

          <div className="px-3 py-2 border-t border-border space-y-1">
            <Link href="/settings/profile">
              <Button
                variant={pathname.startsWith("/settings") ? "secondary" : "ghost"}
                className={`w-full justify-start gap-3 ${pathname.startsWith("/settings") ? "text-primary" : "text-muted-foreground"}`}
              >
                <Settings className="h-5 w-5" />
                <span>Configurações</span>
              </Button>
            </Link>

            <Button
              variant="ghost"
              className="w-full justify-start gap-3 text-destructive hover:text-destructive hover:bg-destructive/10"
              onClick={handleLogout}
              disabled={loggingOut}
            >
              <LogOut className="h-5 w-5" />
              <span>{loggingOut ? "Saindo..." : "Sair da conta"}</span>
            </Button>
          </div>

          {/* User profile at bottom */}
          <div className="p-3 border-t border-border">
            <Link href={`/profile/${profile.username}`}>
              <Button variant="ghost" className="w-full justify-start gap-3">
                <Avatar className="h-10 w-10">
                  <AvatarImage src={profile.avatar_url || undefined} alt={profile.display_name || profile.username} />
                  <AvatarFallback>{(profile.display_name || profile.username)[0].toUpperCase()}</AvatarFallback>
                </Avatar>
                <div className="flex flex-col items-start">
                  <span className="text-sm font-medium">{profile.display_name || profile.username}</span>
                  <span className="text-xs text-muted-foreground">@{profile.username}</span>
                </div>
              </Button>
            </Link>
          </div>
        </div>
      </aside>
    </>
  )
}
