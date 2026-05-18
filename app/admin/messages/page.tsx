'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { MessageSquare, Search, Trash2, Download, Eye, User, Clock } from 'lucide-react'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'

interface Message {
  id: string
  content: string
  created_at: string
  conversation_id: string
  sender: {
    id: string
    username: string
    full_name: string
  } | null
  conversation: {
    id: string
    name: string | null
  } | null
}

export default function AdminMessagesPage() {
  const [messages, setMessages] = useState<Message[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [deleting, setDeleting] = useState<string | null>(null)
  const [selectedMessage, setSelectedMessage] = useState<Message | null>(null)

  useEffect(() => {
    fetchMessages()
  }, [])

  async function fetchMessages() {
    const supabase = createClient()
    const { data } = await supabase
      .from('messages')
      .select(`
        id, content, created_at, conversation_id,
        sender:users!sender_id(id, username, full_name),
        conversation:conversations!conversation_id(id, name)
      `)
      .order('created_at', { ascending: false })
      .limit(100)

    setMessages((data as Message[]) || [])
    setLoading(false)
  }

  async function deleteMessage(messageId: string) {
    if (!confirm('Are you sure you want to delete this message?')) return

    setDeleting(messageId)
    const supabase = createClient()
    await supabase.from('messages').delete().eq('id', messageId)
    setMessages(messages.filter(m => m.id !== messageId))
    setDeleting(null)
    setSelectedMessage(null)
  }

  async function exportMessages() {
    const csv = [
      ['ID', 'Sender', 'Content', 'Conversation ID', 'Created At'].join(','),
      ...messages.map(m => [
        m.id,
        `"${m.sender?.full_name || 'Unknown'}"`,
        `"${m.content.replace(/"/g, '""')}"`,
        m.conversation_id,
        m.created_at
      ].join(','))
    ].join('\n')

    const blob = new Blob([csv], { type: 'text/csv' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `axchat-messages-${new Date().toISOString().split('T')[0]}.csv`
    a.click()
  }

  const filteredMessages = messages.filter(m =>
    m.content.toLowerCase().includes(search.toLowerCase()) ||
    m.sender?.full_name.toLowerCase().includes(search.toLowerCase()) ||
    m.sender?.username.toLowerCase().includes(search.toLowerCase())
  )

  if (loading) {
    return (
      <div className="p-8 flex items-center justify-center min-h-screen">
        <div className="w-12 h-12 border-4 border-purple-500/30 border-t-purple-500 rounded-full animate-spin" />
      </div>
    )
  }

  return (
    <div className="p-8 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-white flex items-center gap-3">
            <MessageSquare className="w-8 h-8 text-purple-500" />
            Message Center
          </h1>
          <p className="text-slate-400 mt-1">View and manage all messages across the platform</p>
        </div>
        <Button onClick={exportMessages} className="bg-gradient-to-r from-purple-500 to-pink-600 hover:opacity-90">
          <Download className="w-4 h-4 mr-2" />
          Export All
        </Button>
      </div>

      {/* Search */}
      <div className="relative max-w-md">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
        <Input
          placeholder="Search messages or users..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="pl-10 bg-slate-800/50 border-slate-700 text-white"
        />
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Card className="bg-slate-900/50 border-slate-800 p-4">
          <p className="text-slate-400 text-sm">Total Messages</p>
          <p className="text-2xl font-bold text-white">{messages.length}</p>
        </Card>
        <Card className="bg-slate-900/50 border-slate-800 p-4">
          <p className="text-slate-400 text-sm">Filtered Results</p>
          <p className="text-2xl font-bold text-purple-400">{filteredMessages.length}</p>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Messages List */}
        <div className="lg:col-span-2">
          <Card className="bg-slate-900/50 border-slate-800 overflow-hidden">
            <div className="p-4 border-b border-slate-800 flex items-center justify-between">
              <h2 className="text-lg font-semibold text-white">All Messages</h2>
              <span className="text-xs text-slate-400">{filteredMessages.length} messages</span>
            </div>
            <div className="max-h-[600px] overflow-y-auto">
              {filteredMessages.length === 0 ? (
                <div className="p-8 text-center text-slate-500">
                  <MessageSquare className="w-12 h-12 mx-auto mb-4 opacity-50" />
                  <p>No messages found</p>
                </div>
              ) : (
                filteredMessages.map((message, index) => (
                  <div
                    key={message.id}
                    onClick={() => setSelectedMessage(message)}
                    className={`p-4 border-b border-slate-800 cursor-pointer hover:bg-slate-800/50 transition-all duration-200 ${
                      selectedMessage?.id === message.id ? 'bg-purple-500/10 border-l-2 border-l-purple-500' : ''
                    }`}
                    style={{ animationDelay: `${index * 30}ms` }}
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex items-start gap-3 flex-1 min-w-0">
                        <div className="w-8 h-8 bg-gradient-to-br from-purple-500 to-pink-600 rounded-full flex items-center justify-center text-white text-sm font-bold flex-shrink-0">
                          {message.sender?.full_name.charAt(0).toUpperCase() || '?'}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium text-blue-400">
                            {message.sender?.full_name || 'Unknown User'}
                          </p>
                          <p className="text-slate-300 text-sm mt-1 line-clamp-2">{message.content}</p>
                        </div>
                      </div>
                      <div className="text-right flex-shrink-0">
                        <p className="text-xs text-slate-500">
                          {new Date(message.created_at).toLocaleDateString()}
                        </p>
                        <p className="text-xs text-slate-600">
                          {new Date(message.created_at).toLocaleTimeString()}
                        </p>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </Card>
        </div>

        {/* Message Detail */}
        <Card className="bg-slate-900/50 border-slate-800 p-6 h-fit sticky top-8">
          <h2 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
            <Eye className="w-5 h-5 text-purple-500" />
            Message Details
          </h2>
          {selectedMessage ? (
            <div className="space-y-4">
              <div className="p-4 bg-slate-800/50 rounded-xl">
                <div className="flex items-center gap-3 mb-3">
                  <div className="w-12 h-12 bg-gradient-to-br from-purple-500 to-pink-600 rounded-full flex items-center justify-center text-white font-bold">
                    {selectedMessage.sender?.full_name.charAt(0).toUpperCase() || '?'}
                  </div>
                  <div>
                    <p className="text-white font-medium">{selectedMessage.sender?.full_name || 'Unknown'}</p>
                    <p className="text-slate-400 text-sm">{selectedMessage.sender?.username || 'N/A'}</p>
                  </div>
                </div>
              </div>

              <div>
                <label className="text-xs text-slate-500 uppercase tracking-wider">Message Content</label>
                <p className="text-white mt-2 p-4 bg-slate-800/30 rounded-xl border border-slate-700">
                  {selectedMessage.content}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-xs text-slate-500 uppercase tracking-wider flex items-center gap-1">
                    <Clock className="w-3 h-3" /> Sent At
                  </label>
                  <p className="text-slate-300 mt-1 text-sm">
                    {new Date(selectedMessage.created_at).toLocaleString()}
                  </p>
                </div>
                <div>
                  <label className="text-xs text-slate-500 uppercase tracking-wider flex items-center gap-1">
                    <User className="w-3 h-3" /> Conversation
                  </label>
                  <p className="text-slate-300 mt-1 text-sm">
                    {selectedMessage.conversation?.name || 'Direct Message'}
                  </p>
                </div>
              </div>

              <Button
                onClick={() => deleteMessage(selectedMessage.id)}
                disabled={deleting === selectedMessage.id}
                className="w-full bg-red-500/20 text-red-400 hover:bg-red-500/30 border border-red-500/30"
              >
                {deleting === selectedMessage.id ? (
                  <div className="w-4 h-4 border-2 border-red-400/30 border-t-red-400 rounded-full animate-spin mr-2" />
                ) : (
                  <Trash2 className="w-4 h-4 mr-2" />
                )}
                Delete Message
              </Button>
            </div>
          ) : (
            <div className="text-center py-12 text-slate-500">
              <MessageSquare className="w-12 h-12 mx-auto mb-4 opacity-50" />
              <p>Select a message to view details</p>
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
