'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { Users, Search, Trash2, Shield, Ban, CheckCircle, Download } from 'lucide-react'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'

interface User {
  id: string
  username: string
  full_name: string
  status: string
  is_admin: boolean
  created_at: string
  avatar_url: string | null
}

export default function AdminUsersPage() {
  const [users, setUsers] = useState<User[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [deleting, setDeleting] = useState<string | null>(null)

  useEffect(() => {
    fetchUsers()
  }, [])

  async function fetchUsers() {
    const supabase = createClient()
    const { data } = await supabase
      .from('users')
      .select('*')
      .order('created_at', { ascending: false })

    setUsers(data || [])
    setLoading(false)
  }

  async function deleteUser(userId: string) {
    if (!confirm('Are you sure you want to delete this user? This action cannot be undone.')) return

    setDeleting(userId)
    const supabase = createClient()
    await supabase.from('users').delete().eq('id', userId)
    setUsers(users.filter(u => u.id !== userId))
    setDeleting(null)
  }

  async function toggleAdmin(userId: string, isAdmin: boolean) {
    const supabase = createClient()
    await supabase.from('users').update({ is_admin: !isAdmin }).eq('id', userId)
    setUsers(users.map(u => u.id === userId ? { ...u, is_admin: !isAdmin } : u))
  }

  async function exportUsers() {
    const csv = [
      ['ID', 'Username', 'Full Name', 'Status', 'Is Admin', 'Created At'].join(','),
      ...users.map(u => [u.id, u.username, u.full_name, u.status, u.is_admin, u.created_at].join(','))
    ].join('\n')

    const blob = new Blob([csv], { type: 'text/csv' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `axchat-users-${new Date().toISOString().split('T')[0]}.csv`
    a.click()
  }

  const filteredUsers = users.filter(u => 
    u.username.toLowerCase().includes(search.toLowerCase()) ||
    u.full_name.toLowerCase().includes(search.toLowerCase())
  )

  if (loading) {
    return (
      <div className="p-8 flex items-center justify-center min-h-screen">
        <div className="w-12 h-12 border-4 border-blue-500/30 border-t-blue-500 rounded-full animate-spin" />
      </div>
    )
  }

  return (
    <div className="p-8 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-white flex items-center gap-3">
            <Users className="w-8 h-8 text-blue-500" />
            User Management
          </h1>
          <p className="text-slate-400 mt-1">Manage all users on the platform</p>
        </div>
        <Button onClick={exportUsers} className="bg-gradient-to-r from-blue-500 to-purple-600 hover:opacity-90">
          <Download className="w-4 h-4 mr-2" />
          Export CSV
        </Button>
      </div>

      {/* Search */}
      <div className="relative max-w-md">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
        <Input
          placeholder="Search users..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="pl-10 bg-slate-800/50 border-slate-700 text-white"
        />
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card className="bg-slate-900/50 border-slate-800 p-4">
          <p className="text-slate-400 text-sm">Total Users</p>
          <p className="text-2xl font-bold text-white">{users.length}</p>
        </Card>
        <Card className="bg-slate-900/50 border-slate-800 p-4">
          <p className="text-slate-400 text-sm">Admins</p>
          <p className="text-2xl font-bold text-purple-400">{users.filter(u => u.is_admin).length}</p>
        </Card>
        <Card className="bg-slate-900/50 border-slate-800 p-4">
          <p className="text-slate-400 text-sm">Online</p>
          <p className="text-2xl font-bold text-green-400">{users.filter(u => u.status === 'online').length}</p>
        </Card>
      </div>

      {/* Users Table */}
      <Card className="bg-slate-900/50 border-slate-800 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-slate-800/50 border-b border-slate-700">
              <tr>
                <th className="text-left p-4 text-slate-400 font-medium">User</th>
                <th className="text-left p-4 text-slate-400 font-medium">Username</th>
                <th className="text-left p-4 text-slate-400 font-medium">Status</th>
                <th className="text-left p-4 text-slate-400 font-medium">Role</th>
                <th className="text-left p-4 text-slate-400 font-medium">Joined</th>
                <th className="text-right p-4 text-slate-400 font-medium">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredUsers.map((user, index) => (
                <tr
                  key={user.id}
                  className="border-b border-slate-800 hover:bg-slate-800/30 transition-colors"
                  style={{ animationDelay: `${index * 50}ms` }}
                >
                  <td className="p-4">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 bg-gradient-to-br from-blue-500 to-purple-600 rounded-full flex items-center justify-center text-white font-bold">
                        {user.full_name.charAt(0).toUpperCase()}
                      </div>
                      <span className="text-white font-medium">{user.full_name}</span>
                    </div>
                  </td>
                  <td className="p-4 text-slate-400">{user.username}</td>
                  <td className="p-4">
                    <div className="flex items-center gap-2">
                      <div className={`w-2 h-2 rounded-full ${user.status === 'online' ? 'bg-green-500 animate-pulse' : 'bg-slate-500'}`} />
                      <span className={user.status === 'online' ? 'text-green-400' : 'text-slate-500'}>
                        {user.status}
                      </span>
                    </div>
                  </td>
                  <td className="p-4">
                    {user.is_admin ? (
                      <span className="px-2 py-1 bg-purple-500/20 text-purple-400 rounded-full text-xs font-medium flex items-center gap-1 w-fit">
                        <Shield className="w-3 h-3" /> Admin
                      </span>
                    ) : (
                      <span className="text-slate-400 text-sm">User</span>
                    )}
                  </td>
                  <td className="p-4 text-slate-400 text-sm">
                    {new Date(user.created_at).toLocaleDateString()}
                  </td>
                  <td className="p-4">
                    <div className="flex items-center justify-end gap-2">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => toggleAdmin(user.id, user.is_admin)}
                        className={user.is_admin ? 'text-purple-400 hover:text-purple-300' : 'text-slate-400 hover:text-white'}
                      >
                        {user.is_admin ? <Ban className="w-4 h-4" /> : <Shield className="w-4 h-4" />}
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => deleteUser(user.id)}
                        disabled={deleting === user.id}
                        className="text-red-400 hover:text-red-300 hover:bg-red-950/20"
                      >
                        {deleting === user.id ? (
                          <div className="w-4 h-4 border-2 border-red-400/30 border-t-red-400 rounded-full animate-spin" />
                        ) : (
                          <Trash2 className="w-4 h-4" />
                        )}
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Footer */}
      <div className="text-center pt-4">
        <p className="text-slate-500 text-sm">
          Founded by <span className="text-blue-400 font-medium">ANSH9BOSS</span>
        </p>
      </div>
    </div>
  )
}
