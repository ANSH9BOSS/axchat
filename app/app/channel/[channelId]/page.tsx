'use client'

import { useState, useEffect, useRef } from 'react'
import { useParams } from 'next/navigation'
import { toast } from 'sonner'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card } from '@/components/ui/card'
import { Hash, Send, Trash2, Upload } from 'lucide-react'
import ReactMarkdown from 'react-markdown'
import { useBlob } from '@vercel/blob/react'
import { subscribeToChannelMessages } from '@/lib/realtime'

interface Message {
  id: string
  channel_id: string
  author_id: string
  content: string
  type: 'text' | 'image' | 'file'
  media_url?: string
  created_at: string
  updated_at: string
  users?: {
    username: string
    full_name: string
  }
}

interface Channel {
  id: string
  name: string
  server_id: string
}

export default function ChannelPage() {
  const params = useParams()
  const channelId = params.channelId as string
  const supabase = createClient()
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const [channel, setChannel] = useState<Channel | null>(null)
  const [messages, setMessages] = useState<Message[]>([])
  const [loading, setLoading] = useState(true)
  const [messageText, setMessageText] = useState('')
  const [isSending, setIsSending] = useState(false)
  const [currentUser, setCurrentUser] = useState<any>(null)
  const [userRole, setUserRole] = useState<string>('')
  const [uploading, setUploading] = useState(false)
  const [typingUsers, setTypingUsers] = useState<string[]>([])

  // Auto-scroll to bottom
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  // Load channel and messages
  useEffect(() => {
    const loadChannelData = async () => {
      try {
        const userId = localStorage.getItem('user_id')
        if (!userId) return

        // Get current user
        const { data: userData } = await supabase
          .from('users')
          .select('*')
          .eq('id', userId)
          .single()

        if (userData) setCurrentUser(userData)

        // Fetch channel
        const { data: channelData, error: channelError } = await supabase
          .from('channels')
          .select('*')
          .eq('id', channelId)
          .single()

        if (channelError) throw channelError
        setChannel(channelData)

        // Get user's role in this server
        const { data: memberData } = await supabase
          .from('server_members')
          .select('roles(name)')
          .eq('server_id', channelData.server_id)
          .eq('user_id', userId)
          .single()

        if (memberData?.roles) {
          setUserRole((memberData.roles as any).name)
        }

        // Fetch messages with user info
        const { data: messagesData, error: messagesError } = await supabase
          .from('messages_global')
          .select('*, users(username, full_name)')
          .eq('channel_id', channelId)
          .order('created_at', { ascending: true })

        if (messagesError) throw messagesError
        setMessages(messagesData || [])

        // Subscribe to new messages using realtime utility
        const unsubscribeMessages = subscribeToChannelMessages(
          channelId,
          (newMessage) => {
            setMessages((prev) => {
              // Check if message already exists
              if (prev.find((m) => m.id === newMessage.id)) {
                return prev.map((m) => (m.id === newMessage.id ? newMessage : m))
              }
              return [...prev, newMessage]
            })
          },
          (messageId) => {
            setMessages((prev) => prev.filter((m) => m.id !== messageId))
          }
        )

        return () => {
          unsubscribeMessages()
        }
      } catch (error) {
        console.error('[v0] Error loading channel:', error)
        toast.error('Failed to load channel')
      } finally {
        setLoading(false)
      }
    }

    if (channelId) {
      loadChannelData()
    }
  }, [channelId, supabase])

  const canDeleteMessage = (message: Message) => {
    if (!currentUser) return false
    if (message.author_id === currentUser.id) return true
    return ['Admin', 'Moderator'].includes(userRole)
  }

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!messageText.trim() || !currentUser) return

    setIsSending(true)

    try {
      const { error } = await supabase.from('messages_global').insert({
        channel_id: channelId,
        author_id: currentUser.id,
        content: messageText,
        type: 'text',
      })

      if (error) {
        toast.error('Failed to send message')
        throw error
      }
      setMessageText('')
    } catch (error) {
      console.error('[v0] Error sending message:', error)
    } finally {
      setIsSending(false)
    }
  }

  const handleDeleteMessage = async (messageId: string) => {
    if (!confirm('Delete this message?')) return

    try {
      const { error } = await supabase
        .from('messages_global')
        .delete()
        .eq('id', messageId)

      if (error) {
        toast.error('Failed to delete message')
        throw error
      }
      toast.success('Message deleted')
    } catch (error) {
      console.error('[v0] Error deleting message:', error)
    }
  }

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file || !currentUser) return

    setUploading(true)

    try {
      // For now, we'll just use a data URL for the image
      const reader = new FileReader()
      reader.onload = async (event) => {
        const dataUrl = event.target?.result as string

        const { error } = await supabase.from('messages_global').insert({
          channel_id: channelId,
          author_id: currentUser.id,
          content: `[Image: ${file.name}]`,
          type: 'image',
          media_url: dataUrl,
        })

        if (error) throw error

        if (fileInputRef.current) {
          fileInputRef.current.value = ''
        }
      }
      reader.readAsDataURL(file)
    } catch (error) {
      console.error('Error uploading file:', error)
    } finally {
      setUploading(false)
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
      </div>
    )
  }

  if (!channel) {
    return (
      <div className="flex items-center justify-center h-full">
        <p className="text-slate-400">Channel not found</p>
      </div>
    )
  }

  return (
    <div className="h-full flex flex-col">
      {/* Header */}
      <div className="h-16 bg-slate-800 border-b border-slate-700 flex items-center px-6 flex-shrink-0">
        <Hash className="w-5 h-5 text-slate-400 mr-2" />
        <h1 className="text-lg font-semibold text-white">{channel.name}</h1>
      </div>

      {/* Messages area */}
      <div className="flex-1 overflow-y-auto p-4 space-y-2">
        {messages.length === 0 ? (
          <div className="flex items-center justify-center h-full text-slate-400">
            <p>No messages yet. Start a conversation!</p>
          </div>
        ) : (
          messages.map((message) => (
            <div
              key={message.id}
              className="group flex gap-3 p-2 rounded hover:bg-slate-700/50 transition-colors"
            >
              <div className="flex-1">
                <div className="flex items-center gap-2">
                  <span className="font-medium text-white">
                    {(message.users as any)?.username || 'Unknown'}
                  </span>
                  <span className="text-xs text-slate-500">
                    {new Date(message.created_at).toLocaleString()}
                  </span>
                </div>

                {message.type === 'image' && message.media_url ? (
                  <div className="mt-1">
                    <img
                      src={message.media_url}
                      alt="Message attachment"
                      className="max-w-xs rounded border border-slate-600"
                    />
                    <p className="text-sm text-slate-400 mt-1">{message.content}</p>
                  </div>
                ) : (
                  <div className="text-slate-300 text-sm mt-1">
                    <ReactMarkdown>{message.content}</ReactMarkdown>
                  </div>
                )}
              </div>

              {canDeleteMessage(message) && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => handleDeleteMessage(message.id)}
                  className="h-6 w-6 p-0 opacity-0 group-hover:opacity-100 transition-opacity"
                >
                  <Trash2 className="w-4 h-4 text-red-400 hover:text-red-300" />
                </Button>
              )}
            </div>
          ))
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Input area */}
      <div className="bg-slate-800 border-t border-slate-700 p-4 flex-shrink-0">
        <form onSubmit={handleSendMessage} className="flex gap-2">
          <input
            ref={fileInputRef}
            type="file"
            onChange={handleFileUpload}
            accept="image/*,.pdf,.doc,.docx"
            className="hidden"
            disabled={uploading}
          />

          <Button
            type="button"
            variant="secondary"
            size="icon"
            onClick={() => fileInputRef.current?.click()}
            disabled={uploading || isSending}
            title="Upload image or file"
          >
            <Upload className="w-4 h-4" />
          </Button>

          <Input
            type="text"
            value={messageText}
            onChange={(e) => setMessageText(e.target.value)}
            placeholder="Message..."
            disabled={isSending || uploading}
            className="bg-slate-700 border-slate-600 text-white placeholder:text-slate-500 flex-1"
          />

          <Button
            type="submit"
            disabled={isSending || !messageText.trim() || uploading}
            className="bg-blue-600 hover:bg-blue-700 text-white"
          >
            <Send className="w-4 h-4" />
          </Button>
        </form>
      </div>
    </div>
  )
}
