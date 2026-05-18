'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { Shield, Users, MessageSquare, BarChart3, Settings, LogOut, Home, Download, Trash2 } from 'lucide-react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Button } from '@/components/ui/button'

const ADMIN_EMAILS = ['anshkumar19zx@gmail.com', 'admin@gmail.com']

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const [isAdmin, setIsAdmin] = useState(false)
  const [loading, setLoading] = useState(true)
  const [adminUser, setAdminUser] = useState<{ username: string; full_name: string } | null>(null)
  const router = useRouter()
  const pathname = usePathname()

  useEffect(() => {
    checkAdminAccess()
  }, [])

  async function checkAdminAccess() {
    const userId = localStorage.getItem('userId')
    if (!userId) {
      router.push('/auth/login')
      return
    }

    const supabase = createClient()
    const { data: user } = await supabase
      .from('users')
      .select('username, full_name, is_admin')
      .eq('id', userId)
      .single()

    if (!user || !user.is_admin || !ADMIN_EMAILS.includes(user.username)) {
      router.push('/app')
      return
    }

    setAdminUser({ username: user.username, full_name: user.full_name })
    setIsAdmin(true)
    setLoading(false)
  }

  async function handleLogout() {
    localStorage.removeItem('userId')
    router.push('/auth/login')
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center">
        <div className="relative">
          <div className="w-16 h-16 border-4 border-blue-500/30 border-t-blue-500 rounded-full animate-spin" />
          <Shield className="w-6 h-6 text-blue-500 absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2" />
        </div>
      </div>
    )
  }

  if (!isAdmin) return null

  const navItems = [
    { href: '/admin', icon: BarChart3, label: 'Dashboard' },
    { href: '/admin/users', icon: Users, label: 'Users' },
    { href: '/admin/messages', icon: MessageSquare, label: 'Messages' },
    { href: '/admin/conversations', icon: MessageSquare, label: 'Conversations' },
    { href: '/admin/export', icon: Download, label: 'Export Data' },
    { href: '/admin/settings', icon: Settings, label: 'Settings' },
  ]

  return (
    <div className="min-h-screen bg-slate-950 flex">
      {/* Animated Background */}
      <div className="fixed inset-0 overflow-hidden pointer-events-none">
        <div className="absolute -top-40 -right-40 w-80 h-80 bg-blue-500/10 rounded-full blur-3xl animate-pulse" />
        <div className="absolute -bottom-40 -left-40 w-80 h-80 bg-purple-500/10 rounded-full blur-3xl animate-pulse delay-1000" />
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-96 h-96 bg-cyan-500/5 rounded-full blur-3xl animate-pulse delay-500" />
      </div>

      {/* Sidebar */}
      <aside className="w-64 bg-slate-900/80 backdrop-blur-xl border-r border-slate-800 flex flex-col z-10">
        {/* Logo */}
        <div className="p-6 border-b border-slate-800">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-gradient-to-br from-blue-500 to-purple-600 rounded-xl flex items-center justify-center animate-pulse">
              <Shield className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-white">AXChat Admin</h1>
              <p className="text-xs text-slate-400">Control Panel</p>
            </div>
          </div>
        </div>

        {/* Navigation */}
        <nav className="flex-1 p-4 space-y-2">
          {navItems.map((item, index) => {
            const isActive = pathname === item.href
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-3 px-4 py-3 rounded-xl transition-all duration-300 group ${
                  isActive
                    ? 'bg-gradient-to-r from-blue-500/20 to-purple-500/20 text-white border border-blue-500/30'
                    : 'text-slate-400 hover:text-white hover:bg-slate-800/50'
                }`}
                style={{ animationDelay: `${index * 100}ms` }}
              >
                <item.icon className={`w-5 h-5 transition-transform duration-300 group-hover:scale-110 ${isActive ? 'text-blue-400' : ''}`} />
                <span className="font-medium">{item.label}</span>
                {isActive && (
                  <div className="ml-auto w-2 h-2 bg-blue-500 rounded-full animate-pulse" />
                )}
              </Link>
            )
          })}
        </nav>

        {/* User Info & Logout */}
        <div className="p-4 border-t border-slate-800 space-y-3">
          <Link href="/app">
            <Button variant="ghost" className="w-full justify-start gap-3 text-slate-400 hover:text-white">
              <Home className="w-4 h-4" />
              Back to App
            </Button>
          </Link>
          
          <div className="px-4 py-3 bg-slate-800/50 rounded-xl">
            <p className="text-sm font-medium text-white truncate">{adminUser?.full_name}</p>
            <p className="text-xs text-slate-400 truncate">{adminUser?.username}</p>
          </div>

          <Button
            variant="ghost"
            onClick={handleLogout}
            className="w-full justify-start gap-3 text-red-400 hover:text-red-300 hover:bg-red-950/20"
          >
            <LogOut className="w-4 h-4" />
            Logout
          </Button>

          {/* Founder Credit */}
          <div className="pt-3 border-t border-slate-700/50">
            <p className="text-xs text-slate-500 text-center">
              Founded by <span className="text-blue-400 font-medium">ANSH9BOSS</span>
            </p>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 overflow-auto z-10">
        {children}
      </main>
    </div>
  )
}
