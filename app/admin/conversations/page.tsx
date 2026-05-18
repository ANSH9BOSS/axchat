'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { MessagesSquare, Search, Trash2, Download, Eye, Users, MessageSquare } from 'lucide-react'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'

interface Conversation {
  id: string
  name: string | null
  is_group: boolean
  created_at: string
  members: Array<{
    user: {
      id: string
      username: string
      full_name: string
    }
  }>
  messages: Array<{
    id: string
    content: string
    created_at: string
  }>
}

export default function AdminConversationsPage() {
  const [conversations, setConversations] = useState<Conversation[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [deleting, setDeleting] = useState<string | null>(null)
  const [selectedConvo, setSelectedConvo] = useState<Conversation | null>(null)

  useEffect(() => {
    fetchConversations()
  }, [])

  async function fetchConversations() {
    const supabase = createClient()
    const { data } = await supabase
      .from('conversations')
      .select(`
        id, name, is_group, created_at,
        members:conversation_members(user:users(id, username, full_name)),
        messages(id, content, created_at)
      `)
      .order('created_at', { ascending: false })

    setConversations((data as unknown as Conversation[]) || [])
    setLoading(false)
  }

  async function deleteConversation(convoId: string) {
    if (!confirm('Are you sure you want to delete this conversation and all its messages?')) return

    setDeleting(convoId)
    const supabase = createClient()
    await supabase.from('conversations').delete().eq('id', convoId)
    setConversations(conversations.filter(c => c.id !== convoId))
    setDeleting(null)
    setSelectedConvo(null)
  }

  async function exportConversations() {
    const data = conversations.map(c => ({
      id: c.id,
      name: c.name || 'Direct Message',
      is_group: c.is_group,
      members: c.members.map(m => m.user?.full_name).join(', '),
      message_count: c.messages.length,
      created_at: c.created_at
    }))

    const csv = [
      ['ID', 'Name', 'Is Group', 'Members', 'Message Count', 'Created At'].join(','),
      ...data.map(c => [
        c.id,
        `"${c.name}"`,
        c.is_group,
        `"${c.members}"`,
        c.message_count,
        c.created_at
      ].join(','))
    ].join('\n')

    const blob = new Blob([csv], { type: 'text/csv' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `axchat-conversations-${new Date().toISOString().split('T')[0]}.csv`
    a.click()
  }

  const filteredConversations = conversations.filter(c =>
    (c.name || '').toLowerCase().includes(search.toLowerCase()) ||
    c.members.some(m => m.user?.full_name.toLowerCase().includes(search.toLowerCase()))
  )

  if (loading) {
    return (
      <div className="p-8 flex items-center justify-center min-h-screen">
        <div className="w-12 h-12 border-4 border-green-500/30 border-t-green-500 rounded-full animate-spin" />
      </div>
    )
  }

  return (
    <div className="p-8 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-white flex items-center gap-3">
            <MessagesSquare className="w-8 h-8 text-green-500" />
            Conversations
          </h1>
          <p className="text-slate-400 mt-1">Monitor all conversations on the platform</p>
        </div>
        <Button onClick={exportConversations} className="bg-gradient-to-r from-green-500 to-emerald-600 hover:opacity-90">
          <Download className="w-4 h-4 mr-2" />
          Export All
        </Button>
      </div>

      {/* Search */}
      <div className="relative max-w-md">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
        <Input
          placeholder="Search conversations..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="pl-10 bg-slate-800/50 border-slate-700 text-white"
        />
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card className="bg-slate-900/50 border-slate-800 p-4">
          <p className="text-slate-400 text-sm">Total Conversations</p>
          <p className="text-2xl font-bold text-white">{conversations.length}</p>
        </Card>
        <Card className="bg-slate-900/50 border-slate-800 p-4">
          <p className="text-slate-400 text-sm">Group Chats</p>
          <p className="text-2xl font-bold text-green-400">{conversations.filter(c => c.is_group).length}</p>
        </Card>
        <Card className="bg-slate-900/50 border-slate-800 p-4">
          <p className="text-slate-400 text-sm">Direct Messages</p>
          <p className="text-2xl font-bold text-blue-400">{conversations.filter(c => !c.is_group).length}</p>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Conversations List */}
        <div className="lg:col-span-2">
          <Card className="bg-slate-900/50 border-slate-800 overflow-hidden">
            <div className="p-4 border-b border-slate-800 flex items-center justify-between">
              <h2 className="text-lg font-semibold text-white">All Conversations</h2>
              <span className="text-xs text-slate-400">{filteredConversations.length} conversations</span>
            </div>
            <div className="max-h-[600px] overflow-y-auto">
              {filteredConversations.length === 0 ? (
                <div className="p-8 text-center text-slate-500">
                  <MessagesSquare className="w-12 h-12 mx-auto mb-4 opacity-50" />
                  <p>No conversations found</p>
                </div>
              ) : (
                filteredConversations.map((convo, index) => (
                  <div
                    key={convo.id}
                    onClick={() => setSelectedConvo(convo)}
                    className={`p-4 border-b border-slate-800 cursor-pointer hover:bg-slate-800/50 transition-all duration-200 ${
                      selectedConvo?.id === convo.id ? 'bg-green-500/10 border-l-2 border-l-green-500' : ''
                    }`}
                    style={{ animationDelay: `${index * 30}ms` }}
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex items-start gap-3 flex-1 min-w-0">
                        <div className={`w-10 h-10 rounded-full flex items-center justify-center text-white ${
                          convo.is_group ? 'bg-gradient-to-br from-green-500 to-emerald-600' : 'bg-gradient-to-br from-blue-500 to-cyan-600'
                        }`}>
                          {convo.is_group ? <Users className="w-5 h-5" /> : <MessageSquare className="w-5 h-5" />}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-white font-medium">
                            {convo.name || convo.members.map(m => m.user?.full_name).join(', ') || 'Unknown'}
                          </p>
                          <p className="text-slate-400 text-sm">
                            {convo.members.length} members | {convo.messages.length} messages
                          </p>
                        </div>
                      </div>
                      <div className="text-right flex-shrink-0">
                        <span className={`px-2 py-1 rounded-full text-xs ${
                          convo.is_group ? 'bg-green-500/20 text-green-400' : 'bg-blue-500/20 text-blue-400'
                        }`}>
                          {convo.is_group ? 'Group' : 'DM'}
                        </span>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </Card>
        </div>

        {/* Conversation Detail */}
        <Card className="bg-slate-900/50 border-slate-800 p-6 h-fit sticky top-8">
          <h2 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
            <Eye className="w-5 h-5 text-green-500" />
            Conversation Details
          </h2>
          {selectedConvo ? (
            <div className="space-y-4">
              <div className="p-4 bg-slate-800/50 rounded-xl">
                <p className="text-white font-medium text-lg">
                  {selectedConvo.name || 'Direct Message'}
                </p>
                <p className="text-slate-400 text-sm mt-1">
                  {selectedConvo.is_group ? 'Group Chat' : 'Private Conversation'}
                </p>
              </div>

              <div>
                <label className="text-xs text-slate-500 uppercase tracking-wider flex items-center gap-1">
                  <Users className="w-3 h-3" /> Members ({selectedConvo.members.length})
                </label>
                <div className="mt-2 space-y-2">
                  {selectedConvo.members.map((member, i) => (
                    <div key={i} className="flex items-center gap-2 p-2 bg-slate-800/30 rounded-lg">
                      <div className="w-6 h-6 bg-gradient-to-br from-blue-500 to-purple-600 rounded-full flex items-center justify-center text-white text-xs font-bold">
                        {member.user?.full_name?.charAt(0) || '?'}
                      </div>
                      <span className="text-slate-300 text-sm">{member.user?.full_name || 'Unknown'}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-xs text-slate-500 uppercase tracking-wider">Messages</label>
                  <p className="text-2xl font-bold text-green-400 mt-1">
                    {selectedConvo.messages.length}
                  </p>
                </div>
                <div>
                  <label className="text-xs text-slate-500 uppercase tracking-wider">Created</label>
                  <p className="text-slate-300 mt-1 text-sm">
                    {new Date(selectedConvo.created_at).toLocaleDateString()}
                  </p>
                </div>
              </div>

              <Button
                onClick={() => deleteConversation(selectedConvo.id)}
                disabled={deleting === selectedConvo.id}
                className="w-full bg-red-500/20 text-red-400 hover:bg-red-500/30 border border-red-500/30"
              >
                {deleting === selectedConvo.id ? (
                  <div className="w-4 h-4 border-2 border-red-400/30 border-t-red-400 rounded-full animate-spin mr-2" />
                ) : (
                  <Trash2 className="w-4 h-4 mr-2" />
                )}
                Delete Conversation
              </Button>
            </div>
          ) : (
            <div className="text-center py-12 text-slate-500">
              <MessagesSquare className="w-12 h-12 mx-auto mb-4 opacity-50" />
              <p>Select a conversation to view details</p>
            </div>
          )}
        </Card>
      </div>

      {/* Footer */}
      <div className="text-center pt-4">
        <p className="text-slate-500 text-sm">
          Founded by <span className="text-blue-400 font-medium">ANSH9BOSS</span>
        </p>
      </div>
    </div>
  )
}
