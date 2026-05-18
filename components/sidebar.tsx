'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { useRouter, usePathname } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { Plus, LogOut, MessageSquare, Users, Cog, Zap, Bell, Camera, Shield } from 'lucide-react'

interface SidebarProps {
  user: any
  onClose?: () => void
}

interface Server {
  id: string
  name: string
  icon_url?: string
}

const ADMIN_EMAILS = ['anshkumar19zx@gmail.com', 'admin@gmail.com']

export default function Sidebar({ user, onClose }: SidebarProps) {
  const router = useRouter()
  const pathname = usePathname()
  const supabase = createClient()
  const [servers, setServers] = useState<Server[]>([])
  const [loading, setLoading] = useState(true)
  const [unreadNotifications, setUnreadNotifications] = useState(0)
  const [isAdmin, setIsAdmin] = useState(false)

  useEffect(() => {
    if (!user?.id) return

    // Check if user is admin
    const checkAdmin = async () => {
      const userId = localStorage.getItem('user_id')
      if (!userId) return

      const { data: userData } = await supabase
        .from('users')
        .select('username, is_admin')
        .eq('id', userId)
        .single()

      if (userData && userData.is_admin && ADMIN_EMAILS.includes(userData.username)) {
        setIsAdmin(true)
      }
    }
    checkAdmin()

    // Fetch user's servers (realtime)
    const fetchServers = async () => {
      const userId = localStorage.getItem('user_id')
      if (!userId) return

      const { data, error } = await supabase
        .from('server_members')
        .select('servers(id, name, icon_url)')
        .eq('user_id', userId)

      if (!error && data) {
        const serverList = data
          .map((item: any) => item.servers)
          .filter(Boolean) as Server[]
        setServers(serverList)
      }
      setLoading(false)
    }

    fetchServers()

    // Fetch unread notifications count
    const fetchNotifications = async () => {
      const userId = localStorage.getItem('user_id')
      if (!userId) return
      const { count } = await supabase
        .from('notifications')
        .select('*', { count: 'exact', head: true })
        .eq('user_id', userId)
        .eq('is_read', false)
      setUnreadNotifications(count || 0)
    }
    fetchNotifications()

    // Subscribe to real-time updates
    const subscription = supabase
      .channel('user_servers')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'server_members',
          filter: `user_id=eq.${user.id}`,
        },
        () => {
          fetchServers()
        }
      )
      .subscribe()

    return () => {
      subscription.unsubscribe()
    }
  }, [user?.id, supabase])

  const handleLogout = async () => {
    localStorage.removeItem('user_id')
    localStorage.removeItem('username')
    router.push('/auth/login')
  }

  const isActive = (path: string) => pathname === path

  return (
    <div className="flex flex-col h-full bg-slate-900">
      {/* Header */}
      <div className="p-4 border-b border-slate-700">
        <h2 className="text-xl font-bold text-white">AXChat</h2>
      </div>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto p-4 space-y-2">
        {/* Main links */}
        <Link href="/app/stories" onClick={onClose}>
          <Button
            variant={isActive('/app/stories') ? 'secondary' : 'ghost'}
            className="w-full justify-start gap-3"
          >
            <Camera className="w-4 h-4" />
            <span>Stories</span>
          </Button>
        </Link>

        <Link href="/app/notifications" onClick={onClose}>
          <Button
            variant={isActive('/app/notifications') ? 'secondary' : 'ghost'}
            className="w-full justify-start gap-3 relative"
          >
            <Bell className="w-4 h-4" />
            <span>Notifications</span>
            {unreadNotifications > 0 && (
              <span className="absolute right-2 top-1/2 -translate-y-1/2 bg-red-500 text-white text-xs rounded-full h-5 w-5 flex items-center justify-center">
                {unreadNotifications > 9 ? '9+' : unreadNotifications}
              </span>
            )}
          </Button>
        </Link>

        <Link href="/app/friends" onClick={onClose}}>
          <Button
            variant={isActive('/app/friends') ? 'secondary' : 'ghost'}
            className="w-full justify-start gap-3"
          >
            <MessageSquare className="w-4 h-4" />
            <span>Friends & DMs</span>
          </Button>
        </Link>

        <div className="pt-4">
          <div className="flex items-center justify-between px-2 mb-2">
            <p className="text-xs font-semibold text-slate-400 uppercase">Servers</p>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                // Open create server modal
                router.push('/app')
              }}
              className="h-6 w-6 p-0"
            >
              <Plus className="w-4 h-4" />
            </Button>
          </div>

          {loading ? (
            <div className="animate-pulse space-y-2">
              {[...Array(3)].map((_, i) => (
                <div key={i} className="h-8 bg-slate-700 rounded" />
              ))}
            </div>
          ) : servers.length > 0 ? (
            <div className="space-y-1">
              {servers.map((server) => (
                <Link
                  key={server.id}
                  href={`/app/server/${server.id}`}
                  onClick={onClose}
                >
                  <Button
                    variant={
                      pathname.includes(`/server/${server.id}`) ? 'secondary' : 'ghost'
                    }
                    className="w-full justify-start gap-2 text-sm"
                  >
                    <div className="w-4 h-4 rounded-full bg-slate-600 flex items-center justify-center">
                      {server.icon_url ? (
                        <img
                          src={server.icon_url}
                          alt={server.name}
                          className="w-full h-full rounded-full object-cover"
                        />
                      ) : (
                        <span className="text-xs">{server.name.charAt(0)}</span>
                      )}
                    </div>
                    <span className="truncate">{server.name}</span>
                  </Button>
                </Link>
              ))}
            </div>
          ) : (
            <p className="text-xs text-slate-500 px-2">No servers yet</p>
          )}
        </div>
      </nav>

      {/* Footer */}
      <div className="border-t border-slate-700 p-4 space-y-2">
        {/* Admin Panel Link - Only visible to admins */}
        {isAdmin && (
          <Link href="/admin" onClick={onClose}>
            <Button
              variant={pathname.startsWith('/admin') ? 'secondary' : 'ghost'}
              className="w-full justify-start gap-3 bg-gradient-to-r from-purple-500/10 to-blue-500/10 border border-purple-500/30 text-purple-400 hover:text-purple-300"
            >
              <Shield className="w-4 h-4" />
              <span>Admin Panel</span>
            </Button>
          </Link>
        )}

        <Link href="/app/settings" onClick={onClose}>
          <Button
            variant={isActive('/app/settings') ? 'secondary' : 'ghost'}
            className="w-full justify-start gap-3"
          >
            <Cog className="w-4 h-4" />
            <span>Settings</span>
          </Button>
        </Link>

        <Button
          variant="ghost"
          onClick={handleLogout}
          className="w-full justify-start gap-3 text-red-400 hover:text-red-300 hover:bg-red-950/20"
        >
          <LogOut className="w-4 h-4" />
          <span>Logout</span>
        </Button>

        {/* Founder Credit */}
        <div className="pt-3 mt-3 border-t border-slate-700/50">
          <p className="text-xs text-slate-500 text-center">
            Founded by <span className="text-blue-400 font-medium">ANSH9BOSS</span>
          </p>
        </div>
      </div>
    </div>
  )
}
