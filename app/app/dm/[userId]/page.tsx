'use client'

import { useState, useEffect, useRef } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Send, Trash2, Image as ImageIcon, Smile, Paperclip } from 'lucide-react'
import ReactMarkdown from 'react-markdown'
import { subscribeToDirectMessages } from '@/lib/realtime'

interface Message {
  id: string
  sender_id: string
  receiver_id: string
  content: string
  type: 'text' | 'image' | 'file'
  media_url?: string
  created_at: string
}

interface Friend {
  id: string
  username: string
  full_name: string
}

export default function DMPage() {
  const params = useParams()
  const router = useRouter()
  const friendId = params.userId as string
  const supabase = createClient()
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const [messages, setMessages] = useState<Message[]>([])
  const [friend, setFriend] = useState<Friend | null>(null)
  const [currentUser, setCurrentUser] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [messageText, setMessageText] = useState('')
  const [isSending, setIsSending] = useState(false)
  const [selectedImage, setSelectedImage] = useState<File | null>(null)
  const [imagePreview, setImagePreview] = useState<string | null>(null)
  const [showGifPicker, setShowGifPicker] = useState(false)

  // Auto-scroll to bottom
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  // Load DM data
  useEffect(() => {
    const loadDMData = async () => {
      try {
        const userId = localStorage.getItem('user_id')
        if (!userId) {
          router.push('/auth/login')
          return
        }

        // Get current user
        const { data: userData } = await supabase
          .from('users')
          .select('*')
          .eq('id', userId)
          .single()

        if (userData) setCurrentUser(userData)

        // Get friend info
        const { data: friendData } = await supabase
          .from('users')
          .select('id, username, full_name')
          .eq('id', friendId)
          .single()

        if (friendData) setFriend(friendData)

        // Fetch messages
        const { data: messagesData, error } = await supabase
          .from('direct_messages')
          .select('*')
          .or(`and(sender_id.eq.${userId},receiver_id.eq.${friendId}),and(sender_id.eq.${friendId},receiver_id.eq.${userId})`)
          .order('created_at', { ascending: true })

        if (!error && messagesData) {
          // Map to expected format
          const mappedMessages = messagesData.map(m => ({
            ...m,
            media_url: m.file_url,
            type: m.file_url ? 'image' : 'text'
          }))
          setMessages(mappedMessages)
        }

        // Subscribe to new messages using realtime utility
        const unsubscribeMessages = subscribeToDirectMessages(
          userId,
          friendId,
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
        console.error('[v0] Error loading DM:', error)
        toast.error('Failed to load messages')
      } finally {
        setLoading(false)
      }
    }

    if (friendId) {
      loadDMData()
    }
  }, [friendId, router, supabase])

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault()
    if ((!messageText.trim() && !selectedImage) || !currentUser) return

    setIsSending(true)

    try {
      let fileUrl = null

      // Upload image if selected
      if (selectedImage) {
        const fileName = `dm_${currentUser.id}_${Date.now()}.${selectedImage.name.split('.').pop()}`
        const { data: uploadData, error: uploadError } = await supabase.storage
          .from('messages')
          .upload(fileName, selectedImage)

        if (uploadError) {
          // Fallback to base64
          fileUrl = imagePreview
        } else {
          const { data: urlData } = supabase.storage.from('messages').getPublicUrl(fileName)
          fileUrl = urlData.publicUrl
        }
      }

      const { error } = await supabase.from('direct_messages').insert({
        sender_id: currentUser.id,
        receiver_id: friendId,
        content: messageText || (selectedImage ? 'Sent an image' : ''),
        file_url: fileUrl,
      })

      if (error) {
        toast.error('Failed to send message')
        throw error
      }
      setMessageText('')
      setSelectedImage(null)
      setImagePreview(null)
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
        .from('direct_messages')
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

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
      </div>
    )
  }

  if (!friend) {
    return (
      <div className="flex items-center justify-center h-full">
        <p className="text-slate-400">Friend not found</p>
      </div>
    )
  }

  return (
    <div className="h-full flex flex-col">
      {/* Header */}
      <div className="h-16 bg-slate-800 border-b border-slate-700 flex items-center px-6 flex-shrink-0">
        <h1 className="text-lg font-semibold text-white">
          {friend.full_name || friend.username}
        </h1>
        <p className="text-xs text-slate-400 ml-2">@{friend.username}</p>
      </div>

      {/* Messages area */}
      <div className="flex-1 overflow-y-auto p-4 space-y-2">
        {messages.length === 0 ? (
          <div className="flex items-center justify-center h-full text-slate-400">
            <p>No messages yet. Start a conversation!</p>
          </div>
        ) : (
          messages.map((message) => {
            const isOwn = message.sender_id === currentUser?.id

            return (
              <div
                key={message.id}
                className={`flex ${isOwn ? 'justify-end' : 'justify-start'} group`}
              >
                <div
                  className={`max-w-xs lg:max-w-md px-4 py-2 rounded-lg ${
                    isOwn
                      ? 'bg-blue-600 text-white'
                      : 'bg-slate-700 text-slate-100'
                  } flex items-start gap-2`}
                >
                  <div className="flex-1">
                    {message.type === 'image' && message.media_url ? (
                      <div>
                        <img
                          src={message.media_url}
                          alt="Message attachment"
                          className="max-w-xs rounded"
                        />
                        <p className="text-xs mt-1 opacity-80">{message.content}</p>
                      </div>
                    ) : (
                      <div className="text-sm">
                        <ReactMarkdown>{message.content}</ReactMarkdown>
                      </div>
                    )}
                    <span className="text-xs opacity-70 mt-1 block">
                      {new Date(message.created_at).toLocaleTimeString()}
                    </span>
                  </div>

                  {isOwn && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleDeleteMessage(message.id)}
                      className="h-5 w-5 p-0 opacity-0 group-hover:opacity-100 transition-opacity"
                    >
                      <Trash2 className="w-3 h-3" />
                    </Button>
                  )}
                </div>
              </div>
            )
          })
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Input area */}
      <div className="bg-slate-800 border-t border-slate-700 p-4 flex-shrink-0">
        <form onSubmit={handleSendMessage} className="flex gap-2">
          <Input
            type="text"
            value={messageText}
            onChange={(e) => setMessageText(e.target.value)}
            placeholder="Type a message..."
            disabled={isSending}
            className="bg-slate-700 border-slate-600 text-white placeholder:text-slate-500 flex-1"
          />

          <Button
            type="submit"
            disabled={isSending || !messageText.trim()}
            className="bg-blue-600 hover:bg-blue-700 text-white"
          >
            <Send className="w-4 h-4" />
          </Button>
        </form>
      </div>
    </div>
  )
}
