'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card } from '@/components/ui/card'
import { Zap } from 'lucide-react'

export default function AppPage() {
  const router = useRouter()
  const supabase = createClient()
  const [showCreateServer, setShowCreateServer] = useState(false)
  const [serverName, setServerName] = useState('')
  const [isLoading, setIsLoading] = useState(false)

  const handleCreateServer = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!serverName.trim()) return

    setIsLoading(true)

    try {
      const userId = localStorage.getItem('user_id')
      if (!userId) return

      // Create server
      const { data: server, error: serverError } = await supabase
        .from('servers')
        .insert({
          name: serverName,
          owner_id: userId,
        })
        .select()
        .single()

      if (serverError) throw serverError

      // First ensure Admin role exists, create if not
      let adminRoleId: string | null = null
      const { data: existingAdminRole } = await supabase
        .from('roles')
        .select('id')
        .eq('name', 'Admin')
        .single()

      if (existingAdminRole) {
        adminRoleId = existingAdminRole.id
      } else {
        // Create Admin role
        const { data: newRole } = await supabase
          .from('roles')
          .insert({ name: 'Admin', permissions: { admin: true, manage_channels: true, manage_members: true } })
          .select()
          .single()
        if (newRole) adminRoleId = newRole.id
      }

      // Add owner as server member with Admin role
      if (adminRoleId) {
        await supabase.from('server_members').insert({
          server_id: server.id,
          user_id: userId,
          role_id: adminRoleId,
        })
      } else {
        // Fallback: add without role
        await supabase.from('server_members').insert({
          server_id: server.id,
          user_id: userId,
        })
      }

      // Create default #general channel
      await supabase.from('channels').insert({
        server_id: server.id,
        name: 'general',
        type: 'text',
      })

      setServerName('')
      setShowCreateServer(false)
      router.push(`/app/server/${server.id}`)
    } catch (error) {
      console.error('Error creating server:', error)
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="w-full h-full flex flex-col items-center justify-center p-4">
      <Card className="max-w-md w-full bg-slate-800 border-slate-700">
        <div className="p-8 text-center space-y-6">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-blue-500/10 border border-blue-500/50">
            <Zap className="w-8 h-8 text-blue-400" />
          </div>

          <div>
            <h2 className="text-2xl font-bold text-white mb-2">Welcome to AXChat</h2>
            <p className="text-slate-400 text-sm">
              Create a server or join one to get started
            </p>
          </div>

          {!showCreateServer ? (
            <Button
              onClick={() => setShowCreateServer(true)}
              className="w-full bg-blue-600 hover:bg-blue-700"
            >
              Create a Server
            </Button>
          ) : (
            <form onSubmit={handleCreateServer} className="space-y-3">
              <div>
                <label className="block text-sm font-medium text-slate-300 mb-1">
                  Server Name
                </label>
                <Input
                  type="text"
                  value={serverName}
                  onChange={(e) => setServerName(e.target.value)}
                  placeholder="My Awesome Server"
                  disabled={isLoading}
                  className="bg-slate-700 border-slate-600"
                  autoFocus
                />
              </div>

              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => {
                    setShowCreateServer(false)
                    setServerName('')
                  }}
                  disabled={isLoading}
                  className="flex-1"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={isLoading || !serverName.trim()}
                  className="flex-1 bg-blue-600 hover:bg-blue-700"
                >
                  {isLoading ? 'Creating...' : 'Create'}
                </Button>
              </div>
            </form>
          )}
        </div>
      </Card>
    </div>
  )
}
