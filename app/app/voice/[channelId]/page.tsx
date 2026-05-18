'use client'

import { useState, useEffect, useRef } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Mic, MicOff, Phone, PhoneOff, Users } from 'lucide-react'

interface VoiceSession {
  id: string
  user_id: string
  joined_at: string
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

export default function VoiceChannelPage() {
  const params = useParams()
  const router = useRouter()
  const channelId = params.channelId as string
  const supabase = createClient()

  const [channel, setChannel] = useState<Channel | null>(null)
  const [activeSessions, setActiveSessions] = useState<VoiceSession[]>([])
  const [loading, setLoading] = useState(true)
  const [isInCall, setIsInCall] = useState(false)
  const [isMuted, setIsMuted] = useState(false)
  const [currentUser, setCurrentUser] = useState<any>(null)

  const localAudioRef = useRef<HTMLAudioElement>(null)
  const peerConnectionsRef = useRef<Map<string, RTCPeerConnection>>(new Map())
  const dataChannelsRef = useRef<Map<string, RTCDataChannel>>(new Map())

  // Load channel data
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
        const { data: channelData } = await supabase
          .from('channels')
          .select('*')
          .eq('id', channelId)
          .single()

        if (channelData) setChannel(channelData)

        // Fetch active voice sessions
        const { data: sessionsData } = await supabase
          .from('voice_sessions')
          .select('*, users(username, full_name)')
          .eq('channel_id', channelId)
          .is('left_at', null)

        if (sessionsData) setActiveSessions(sessionsData)

        // Subscribe to voice session changes
        const sub = supabase
          .channel(`voice_${channelId}`)
          .on(
            'postgres_changes',
            {
              event: '*',
              schema: 'public',
              table: 'voice_sessions',
              filter: `channel_id=eq.${channelId}`,
            },
            () => {
              // Refetch sessions
              supabase
                .from('voice_sessions')
                .select('*, users(username, full_name)')
                .eq('channel_id', channelId)
                .is('left_at', null)
                .then(({ data }) => {
                  if (data) setActiveSessions(data)
                })
            }
          )
          .subscribe()

        return () => {
          sub.unsubscribe()
        }
      } catch (error) {
        console.error('Error loading channel:', error)
      } finally {
        setLoading(false)
      }
    }

    if (channelId) {
      loadChannelData()
    }
  }, [channelId, supabase])

  const handleJoinCall = async () => {
    if (!currentUser) return

    try {
      // Request microphone access
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true },
        video: false,
      })

      if (localAudioRef.current) {
        localAudioRef.current.srcObject = stream
      }

      // Create voice session in database
      const { data: session, error } = await supabase
        .from('voice_sessions')
        .insert({
          channel_id: channelId,
          user_id: currentUser.id,
        })
        .select()
        .single()

      if (error) throw error

      setIsInCall(true)

      // For simplicity, store the media stream for local use
      // In a production app, you would use a WebRTC signaling server
      // or a service like Agora/Daily.co for actual peer-to-peer audio

      return () => {
        // Cleanup on unmount
        stream.getTracks().forEach((track) => track.stop())
      }
    } catch (error) {
      console.error('Error joining call:', error)
      if (error instanceof DOMException && error.name === 'NotAllowedError') {
        alert('Microphone access denied. Please check your browser permissions.')
      }
    }
  }

  const handleLeaveCall = async () => {
    if (!currentUser) return

    try {
      // Stop all audio tracks
      if (localAudioRef.current?.srcObject) {
        const stream = localAudioRef.current.srcObject as MediaStream
        stream.getTracks().forEach((track) => track.stop())
      }

      // Close all peer connections
      peerConnectionsRef.current.forEach((pc) => pc.close())
      peerConnectionsRef.current.clear()
      dataChannelsRef.current.clear()

      // Update voice session to mark as left
      const { data: session } = await supabase
        .from('voice_sessions')
        .select('id')
        .eq('channel_id', channelId)
        .eq('user_id', currentUser.id)
        .is('left_at', null)
        .single()

      if (session) {
        await supabase
          .from('voice_sessions')
          .update({ left_at: new Date().toISOString() })
          .eq('id', session.id)
      }

      setIsInCall(false)
      setIsMuted(false)
    } catch (error) {
      console.error('Error leaving call:', error)
    }
  }

  const handleToggleMute = async () => {
    if (localAudioRef.current?.srcObject) {
      const stream = localAudioRef.current.srcObject as MediaStream
      stream.getAudioTracks().forEach((track) => {
        track.enabled = isMuted
      })
      setIsMuted(!isMuted)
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
    <div className="h-full flex flex-col items-center justify-center p-4 bg-gradient-to-br from-slate-800 to-slate-900 gap-6">
      <Card className="w-full max-w-2xl bg-slate-800 border-slate-700">
        <div className="p-8">
          {/* Channel info */}
          <div className="text-center mb-8">
            <h1 className="text-3xl font-bold text-white mb-2">{channel.name}</h1>
            <p className="text-slate-400">Voice Channel</p>
          </div>

          {/* Active participants */}
          <div className="mb-8">
            <div className="flex items-center gap-2 mb-4">
              <Users className="w-5 h-5 text-slate-400" />
              <p className="text-sm font-semibold text-slate-300">
                {activeSessions.length} participant{activeSessions.length !== 1 ? 's' : ''}
              </p>
            </div>

            {activeSessions.length > 0 ? (
              <div className="space-y-2">
                {activeSessions.map((session) => {
                  const user = (session.users as any)
                  return (
                    <div
                      key={session.id}
                      className="flex items-center gap-3 p-3 bg-slate-700/50 rounded"
                    >
                      <div className="w-3 h-3 rounded-full bg-green-500 animate-pulse"></div>
                      <span className="text-slate-300">
                        {user?.username || 'Unknown'}
                      </span>
                      {session.user_id === currentUser?.id && (
                        <span className="ml-auto text-xs text-slate-400">(You)</span>
                      )}
                    </div>
                  )
                })}
              </div>
            ) : (
              <p className="text-sm text-slate-400">No one is in this channel</p>
            )}
          </div>

          {/* Call controls */}
          <div className="flex flex-col gap-4">
            <audio ref={localAudioRef} autoPlay muted />

            {!isInCall ? (
              <Button
                onClick={handleJoinCall}
                className="w-full h-12 bg-green-600 hover:bg-green-700 text-white text-lg font-semibold"
              >
                <Phone className="w-5 h-5 mr-2" />
                Join Voice Channel
              </Button>
            ) : (
              <>
                <div className="flex gap-2">
                  <Button
                    onClick={handleToggleMute}
                    variant={isMuted ? 'secondary' : 'default'}
                    className="flex-1 h-12"
                  >
                    {isMuted ? (
                      <>
                        <MicOff className="w-5 h-5 mr-2" />
                        Unmute
                      </>
                    ) : (
                      <>
                        <Mic className="w-5 h-5 mr-2" />
                        Mute
                      </>
                    )}
                  </Button>

                  <Button
                    onClick={handleLeaveCall}
                    variant="destructive"
                    className="flex-1 h-12"
                  >
                    <PhoneOff className="w-5 h-5 mr-2" />
                    Leave Call
                  </Button>
                </div>

                <div className="text-center">
                  <p className="text-sm text-slate-400">
                    {isMuted ? 'Microphone is muted' : 'Your microphone is on'}
                  </p>
                </div>
              </>
            )}

            <p className="text-xs text-slate-500 text-center">
              Note: This is a basic WebRTC infrastructure. For production use,
              integrate with Agora, Daily.co, or similar services for reliability.
            </p>
          </div>
        </div>
      </Card>
    </div>
  )
}
