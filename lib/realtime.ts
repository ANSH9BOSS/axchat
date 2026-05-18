import { createClient } from '@/lib/supabase/client'

/**
 * Realtime utilities for Supabase Realtime subscriptions
 */

interface PresenceUser {
  userId: string
  username: string
  isOnline: boolean
  lastSeen: string
}

/**
 * Subscribe to real-time message updates in a channel
 */
export const subscribeToChannelMessages = (
  channelId: string,
  onNewMessage: (message: any) => void,
  onDeleteMessage: (messageId: string) => void
) => {
  const supabase = createClient()

  const subscription = supabase
    .channel(`channel_${channelId}`)
    .on(
      'postgres_changes',
      {
        event: 'INSERT',
        schema: 'public',
        table: 'messages',
        filter: `channel_id=eq.${channelId}`,
      },
      (payload) => {
        // Fetch new message with user info
        supabase
          .from('messages')
          .select('*, users(username, full_name)')
          .eq('id', payload.new.id)
          .single()
          .then(({ data }) => {
            if (data) {
              onNewMessage(data)
            }
          })
      }
    )
    .on(
      'postgres_changes',
      {
        event: 'DELETE',
        schema: 'public',
        table: 'messages',
        filter: `channel_id=eq.${channelId}`,
      },
      (payload) => {
        onDeleteMessage(payload.old.id)
      }
    )
    .on(
      'postgres_changes',
      {
        event: 'UPDATE',
        schema: 'public',
        table: 'messages',
        filter: `channel_id=eq.${channelId}`,
      },
      (payload) => {
        onNewMessage(payload.new)
      }
    )
    .subscribe()

  return () => {
    subscription.unsubscribe()
  }
}

/**
 * Subscribe to real-time direct messages
 */
export const subscribeToDirectMessages = (
  userId: string,
  friendId: string,
  onNewMessage: (message: any) => void,
  onDeleteMessage: (messageId: string) => void
) => {
  const supabase = createClient()

  const subscription = supabase
    .channel(`dm_${userId}_${friendId}`)
    .on(
      'postgres_changes',
      {
        event: 'INSERT',
        schema: 'public',
        table: 'direct_messages',
      },
      (payload) => {
        const msg = payload.new
        if (
          (msg.sender_id === userId && msg.receiver_id === friendId) ||
          (msg.sender_id === friendId && msg.receiver_id === userId)
        ) {
          onNewMessage(msg)
        }
      }
    )
    .on(
      'postgres_changes',
      {
        event: 'DELETE',
        schema: 'public',
        table: 'direct_messages',
      },
      (payload) => {
        onDeleteMessage(payload.old.id)
      }
    )
    .on(
      'postgres_changes',
      {
        event: 'UPDATE',
        schema: 'public',
        table: 'direct_messages',
      },
      (payload) => {
        onNewMessage(payload.new)
      }
    )
    .subscribe()

  return () => {
    subscription.unsubscribe()
  }
}

/**
 * Subscribe to presence updates (online/offline status)
 */
export const subscribeToPresence = (
  userId: string,
  onPresenceChange: (presenceData: PresenceUser[]) => void
) => {
  const supabase = createClient()

  // Track user presence
  const channel = supabase.channel('user_presence', {
    config: {
      broadcast: { self: true },
    },
  })

  // Subscribe to presence state
  const subscription = channel
    .on('presence', { event: 'sync' }, () => {
      const state = channel.presenceState()
      const presenceData = Object.entries(state).map(([id, data]: any) => ({
        userId: data[0]?.userId || id,
        username: data[0]?.username || 'Unknown',
        isOnline: true,
        lastSeen: new Date().toISOString(),
      }))
      onPresenceChange(presenceData)
    })
    .on('presence', { event: 'join' }, ({ key, newPresences }) => {
      console.log(`[v0] User joined:`, newPresences)
    })
    .on('presence', { event: 'leave' }, ({ key, leftPresences }) => {
      console.log(`[v0] User left:`, leftPresences)
    })
    .subscribe(async (status) => {
      if (status === 'SUBSCRIBED') {
        // Track current user
        await channel.track({
          userId,
          username: localStorage.getItem('username') || 'User',
          timestamp: new Date().toISOString(),
        })
      }
    })

  return () => {
    channel.untrack()
    subscription.unsubscribe()
  }
}

/**
 * Subscribe to friend request notifications
 */
export const subscribeToFriendRequests = (
  userId: string,
  onNewRequest: (request: any) => void,
  onRequestUpdate: (request: any) => void
) => {
  const supabase = createClient()

  const subscription = supabase
    .channel(`friend_requests_${userId}`)
    .on(
      'postgres_changes',
      {
        event: 'INSERT',
        schema: 'public',
        table: 'friend_requests',
        filter: `receiver_id=eq.${userId}`,
      },
      (payload) => {
        onNewRequest(payload.new)
      }
    )
    .on(
      'postgres_changes',
      {
        event: 'UPDATE',
        schema: 'public',
        table: 'friend_requests',
        filter: `receiver_id=eq.${userId}`,
      },
      (payload) => {
        onRequestUpdate(payload.new)
      }
    )
    .subscribe()

  return () => {
    subscription.unsubscribe()
  }
}

/**
 * Subscribe to typing indicators
 */
export const subscribeToTyping = (
  channelId: string,
  userId: string,
  onTyping: (typingUsers: string[]) => void
) => {
  const supabase = createClient()

  const channel = supabase.channel(`typing_${channelId}`, {
    config: {
      broadcast: { self: false },
    },
  })

  const typingTimers: Record<string, NodeJS.Timeout> = {}

  const subscription = channel
    .on('broadcast', { event: 'typing' }, ({ payload }) => {
      const typingUser = payload.userId
      const username = payload.username

      // Clear existing timer
      if (typingTimers[typingUser]) {
        clearTimeout(typingTimers[typingUser])
      }

      // Set timeout to clear typing status after 3 seconds
      typingTimers[typingUser] = setTimeout(() => {
        delete typingTimers[typingUser]
        onTyping(Object.keys(typingTimers))
      }, 3000)

      onTyping(Object.keys(typingTimers))
    })
    .subscribe()

  // Send typing event
  const sendTyping = () => {
    channel.send({
      type: 'broadcast',
      event: 'typing',
      payload: {
        userId,
        username: localStorage.getItem('username') || 'User',
      },
    })
  }

  return {
    sendTyping,
    unsubscribe: () => {
      subscription.unsubscribe()
      Object.values(typingTimers).forEach(clearTimeout)
    },
  }
}
