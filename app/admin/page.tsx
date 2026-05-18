'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { Users, MessageSquare, MessagesSquare, TrendingUp, Activity, Shield, Zap } from 'lucide-react'
import { Card } from '@/components/ui/card'

interface Stats {
  totalUsers: number
  totalMessages: number
  totalConversations: number
  activeUsers: number
  recentMessages: Array<{
    id: string
    content: string
    created_at: string
    sender: { username: string; full_name: string } | null
  }>
  recentUsers: Array<{
    id: string
    username: string
    full_name: string
    created_at: string
    status: string
  }>
}

export default function AdminDashboard() {
  const [stats, setStats] = useState<Stats>({
    totalUsers: 0,
    totalMessages: 0,
    totalConversations: 0,
    activeUsers: 0,
    recentMessages: [],
    recentUsers: []
  })
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetchStats()
  }, [])

  async function fetchStats() {
    const supabase = createClient()

    const [usersRes, messagesRes, conversationsRes, activeUsersRes, recentMessagesRes, recentUsersRes] = await Promise.all([
      supabase.from('users').select('id', { count: 'exact' }),
      supabase.from('messages').select('id', { count: 'exact' }),
      supabase.from('conversations').select('id', { count: 'exact' }),
      supabase.from('users').select('id', { count: 'exact' }).eq('status', 'online'),
      supabase.from('messages').select('id, content, created_at, sender:users!sender_id(username, full_name)').order('created_at', { ascending: false }).limit(5),
      supabase.from('users').select('id, username, full_name, created_at, status').order('created_at', { ascending: false }).limit(5)
    ])

    setStats({
      totalUsers: usersRes.count || 0,
      totalMessages: messagesRes.count || 0,
      totalConversations: conversationsRes.count || 0,
      activeUsers: activeUsersRes.count || 0,
      recentMessages: (recentMessagesRes.data as Stats['recentMessages']) || [],
      recentUsers: recentUsersRes.data || []
    })
    setLoading(false)
  }

  const statCards = [
    { label: 'Total Users', value: stats.totalUsers, icon: Users, color: 'from-blue-500 to-cyan-500', bgColor: 'bg-blue-500/10' },
    { label: 'Total Messages', value: stats.totalMessages, icon: MessageSquare, color: 'from-purple-500 to-pink-500', bgColor: 'bg-purple-500/10' },
    { label: 'Conversations', value: stats.totalConversations, icon: MessagesSquare, color: 'from-green-500 to-emerald-500', bgColor: 'bg-green-500/10' },
    { label: 'Active Users', value: stats.activeUsers, icon: Activity, color: 'from-orange-500 to-amber-500', bgColor: 'bg-orange-500/10' },
  ]

  if (loading) {
    return (
      <div className="p-8 flex items-center justify-center min-h-screen">
        <div className="w-12 h-12 border-4 border-blue-500/30 border-t-blue-500 rounded-full animate-spin" />
      </div>
    )
  }

  return (
    <div className="p-8 space-y-8">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-white flex items-center gap-3">
            <Shield className="w-8 h-8 text-blue-500" />
            Admin Dashboard
          </h1>
          <p className="text-slate-400 mt-1">Welcome back! Here&apos;s what&apos;s happening with AXChat.</p>
        </div>
        <div className="flex items-center gap-2 px-4 py-2 bg-green-500/10 border border-green-500/30 rounded-full">
          <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse" />
          <span className="text-green-400 text-sm font-medium">System Online</span>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {statCards.map((stat, index) => (
          <Card
            key={stat.label}
            className={`${stat.bgColor} border-slate-800 p-6 relative overflow-hidden group hover:scale-105 transition-all duration-300`}
            style={{ animationDelay: `${index * 100}ms` }}
          >
            <div className="absolute top-0 right-0 w-20 h-20 bg-gradient-to-br opacity-20 rounded-full -translate-y-1/2 translate-x-1/2 group-hover:scale-150 transition-transform duration-500" />
            <div className="flex items-start justify-between">
              <div>
                <p className="text-slate-400 text-sm font-medium">{stat.label}</p>
                <p className={`text-4xl font-bold mt-2 bg-gradient-to-r ${stat.color} bg-clip-text text-transparent`}>
                  {stat.value.toLocaleString()}
                </p>
              </div>
              <div className={`w-12 h-12 rounded-xl bg-gradient-to-br ${stat.color} flex items-center justify-center shadow-lg`}>
                <stat.icon className="w-6 h-6 text-white" />
              </div>
            </div>
            <div className="mt-4 flex items-center gap-2 text-sm">
              <TrendingUp className="w-4 h-4 text-green-400" />
              <span className="text-green-400">Live data</span>
            </div>
          </Card>
        ))}
      </div>

      {/* Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent Messages */}
        <Card className="bg-slate-900/50 border-slate-800 p-6">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-xl font-bold text-white flex items-center gap-2">
              <MessageSquare className="w-5 h-5 text-purple-500" />
              Recent Messages
            </h2>
            <Zap className="w-5 h-5 text-yellow-500 animate-pulse" />
          </div>
          <div className="space-y-4">
            {stats.recentMessages.length === 0 ? (
              <p className="text-slate-500 text-center py-8">No messages yet</p>
            ) : (
              stats.recentMessages.map((message, index) => (
                <div
                  key={message.id}
                  className="p-4 bg-slate-800/50 rounded-xl border border-slate-700/50 hover:border-purple-500/30 transition-all duration-300"
                  style={{ animationDelay: `${index * 50}ms` }}
                >
                  <div className="flex items-start justify-between">
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-blue-400">
                        {message.sender?.full_name || 'Unknown User'}
                      </p>
                      <p className="text-slate-300 mt-1 truncate">{message.content}</p>
                    </div>
                    <span className="text-xs text-slate-500 ml-4 whitespace-nowrap">
                      {new Date(message.created_at).toLocaleTimeString()}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        </Card>

        {/* Recent Users */}
        <Card className="bg-slate-900/50 border-slate-800 p-6">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-xl font-bold text-white flex items-center gap-2">
              <Users className="w-5 h-5 text-blue-500" />
              Recent Users
            </h2>
            <Activity className="w-5 h-5 text-green-500 animate-pulse" />
          </div>
          <div className="space-y-4">
            {stats.recentUsers.length === 0 ? (
              <p className="text-slate-500 text-center py-8">No users yet</p>
            ) : (
              stats.recentUsers.map((user, index) => (
                <div
                  key={user.id}
                  className="p-4 bg-slate-800/50 rounded-xl border border-slate-700/50 hover:border-blue-500/30 transition-all duration-300 flex items-center justify-between"
                  style={{ animationDelay: `${index * 50}ms` }}
                >
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-gradient-to-br from-blue-500 to-purple-600 rounded-full flex items-center justify-center text-white font-bold">
                      {user.full_name.charAt(0).toUpperCase()}
                    </div>
                    <div>
                      <p className="text-sm font-medium text-white">{user.full_name}</p>
                      <p className="text-xs text-slate-400">{user.username}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className={`w-2 h-2 rounded-full ${user.status === 'online' ? 'bg-green-500' : 'bg-slate-500'}`} />
                    <span className={`text-xs ${user.status === 'online' ? 'text-green-400' : 'text-slate-500'}`}>
                      {user.status}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        </Card>
      </div>

      {/* Footer */}
      <div className="text-center pt-8 border-t border-slate-800">
        <p className="text-slate-500 text-sm">
          AXChat Admin Panel - Founded by <span className="text-blue-400 font-medium">ANSH9BOSS</span>
        </p>
      </div>
    </div>
  )
}
