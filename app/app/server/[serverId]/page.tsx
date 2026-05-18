'use client'

import { useState, useEffect } from 'react'
import { useParams } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card } from '@/components/ui/card'
import { Hash, Mic, Plus, Trash2 } from 'lucide-react'

interface Channel {
  id: string
  name: string
  type: 'text' | 'voice'
  server_id: string
}

interface Server {
  id: string
  name: string
  owner_id: string
}

export default function ServerPage() {
  const params = useParams()
  const serverId = params.serverId as string
  const supabase = createClient()

  const [server, setServer] = useState<Server | null>(null)
  const [channels, setChannels] = useState<Channel[]>([])
  const [loading, setLoading] = useState(true)
  const [showCreateChannel, setShowCreateChannel] = useState(false)
  const [newChannelName, setNewChannelName] = useState('')
  const [newChannelType, setNewChannelType] = useState<'text' | 'voice'>('text')
  const [isCreating, setIsCreating] = useState(false)
  const [isOwner, setIsOwner] = useState(false)

  useEffect(() => {
    const loadServerData = async () => {
      try {
        const userId = localStorage.getItem('user_id')
        if (!userId) return

        // Fetch server
        const { data: serverData, error: serverError } = await supabase
          .from('servers')
          .select('*')
          .eq('id', serverId)
          .single()

        if (serverError) throw serverError

        setServer(serverData)
        setIsOwner(serverData.owner_id === userId)

        // Fetch channels
        const { data: channelsData, error: channelsError } = await supabase
          .from('channels')
          .select('*')
          .eq('server_id', serverId)
          .order('type', { ascending: true })

        if (channelsError) throw channelsError

        setChannels(channelsData || [])

        // Subscribe to real-time updates
        const channelSub = supabase
          .channel(`server_${serverId}_channels`)
          .on(
            'postgres_changes',
            {
              event: '*',
              schema: 'public',
              table: 'channels',
              filter: `server_id=eq.${serverId}`,
            },
            () => {
              // Refetch channels
              supabase
                .from('channels')
                .select('*')
                .eq('server_id', serverId)
                .then(({ data }) => {
                  if (data) setChannels(data)
                })
            }
          )
          .subscribe()

        return () => {
          channelSub.unsubscribe()
        }
      } catch (error) {
        console.error('Error loading server:', error)
      } finally {
        setLoading(false)
      }
    }

    if (serverId) {
      loadServerData()
    }
  }, [serverId, supabase])

  const handleCreateChannel = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newChannelName.trim() || !isOwner) return

    setIsCreating(true)

    try {
      const { error } = await supabase.from('channels').insert({
        server_id: serverId,
        name: newChannelName.toLowerCase().replace(/\s+/g, '-'),
        type: newChannelType,
      })

      if (error) throw error

      setNewChannelName('')
      setShowCreateChannel(false)
    } catch (error) {
      console.error('Error creating channel:', error)
    } finally {
      setIsCreating(false)
    }
  }

  const handleDeleteChannel = async (channelId: string) => {
    if (!isOwner || !confirm('Are you sure you want to delete this channel?')) return

    try {
      const { error } = await supabase
        .from('channels')
        .delete()
        .eq('id', channelId)

      if (error) throw error
    } catch (error) {
      console.error('Error deleting channel:', error)
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
      </div>
    )
  }

  if (!server) {
    return (
      <div className="flex items-center justify-center h-full">
        <p className="text-slate-400">Server not found</p>
      </div>
    )
  }

  return (
    <div className="h-full flex flex-col md:flex-row">
      {/* Channel sidebar */}
      <div className="w-full md:w-64 bg-slate-800 border-r border-slate-700 flex flex-col overflow-hidden">
        {/* Server header */}
        <div className="p-4 border-b border-slate-700">
          <h2 className="text-lg font-bold text-white truncate">{server.name}</h2>
          <p className="text-xs text-slate-400">Server</p>
        </div>

        {/* Channels list */}
        <div className="flex-1 overflow-y-auto p-3 space-y-2">
          <div className="flex items-center justify-between px-2 mb-3">
            <p className="text-xs font-semibold text-slate-400 uppercase">Channels</p>
            {isOwner && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setShowCreateChannel(true)}
                className="h-6 w-6 p-0"
              >
                <Plus className="w-4 h-4" />
              </Button>
            )}
          </div>

          {channels.length > 0 ? (
            <div className="space-y-1">
              {channels.map((channel) => (
                <div key={channel.id} className="flex items-center justify-between p-0 rounded hover:bg-slate-700 group transition-colors">
                  <a
                    href={channel.type === 'text' ? `/app/channel/${channel.id}` : `/app/voice/${channel.id}`}
                    className="flex items-center gap-2 flex-1 min-w-0 p-2 text-sm text-slate-300 hover:text-white"
                  >
                    {channel.type === 'text' ? (
                      <Hash className="w-4 h-4 text-slate-400 flex-shrink-0" />
                    ) : (
                      <Mic className="w-4 h-4 text-slate-400 flex-shrink-0" />
                    )}
                    <span className="truncate">{channel.name}</span>
                  </a>

                  {isOwner && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleDeleteChannel(channel.id)}
                      className="h-6 w-6 p-0 opacity-0 group-hover:opacity-100 transition-opacity mr-1"
                    >
                      <Trash2 className="w-4 h-4 text-red-400 hover:text-red-300" />
                    </Button>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-slate-500 px-2">No channels yet</p>
          )}
        </div>
      </div>

      {/* Main content area */}
      <div className="flex-1 flex flex-col items-center justify-center p-4 md:p-8 min-h-96">
        {showCreateChannel ? (
          <Card className="w-full max-w-md bg-slate-800 border-slate-700">
            <div className="p-6">
              <h3 className="text-lg font-semibold text-white mb-4">Create Channel</h3>

              <form onSubmit={handleCreateChannel} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-1">
                    Channel Name
                  </label>
                  <Input
                    type="text"
                    value={newChannelName}
                    onChange={(e) => setNewChannelName(e.target.value)}
                    placeholder="channel-name"
                    disabled={isCreating}
                    className="bg-slate-700 border-slate-600"
                    autoFocus
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-2">
                    Channel Type
                  </label>
                  <div className="flex gap-2">
                    <Button
                      type="button"
                      variant={newChannelType === 'text' ? 'default' : 'secondary'}
                      onClick={() => setNewChannelType('text')}
                      disabled={isCreating}
                      className="flex-1"
                    >
                      Text
                    </Button>
                    <Button
                      type="button"
                      variant={newChannelType === 'voice' ? 'default' : 'secondary'}
                      onClick={() => setNewChannelType('voice')}
                      disabled={isCreating}
                      className="flex-1"
                    >
                      Voice
                    </Button>
                  </div>
                </div>

                <div className="flex gap-2">
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => {
                      setShowCreateChannel(false)
                      setNewChannelName('')
                    }}
                    disabled={isCreating}
                    className="flex-1"
                  >
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    disabled={isCreating || !newChannelName.trim()}
                    className="flex-1 bg-blue-600 hover:bg-blue-700"
                  >
                    {isCreating ? 'Creating...' : 'Create'}
                  </Button>
                </div>
              </form>
            </div>
          </Card>
        ) : (
          <div className="text-center">
            <p className="text-slate-400 mb-4">Select a channel to get started</p>
            {isOwner && (
              <Button
                onClick={() => setShowCreateChannel(true)}
                className="bg-blue-600 hover:bg-blue-700"
              >
                Create a Channel
              </Button>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
