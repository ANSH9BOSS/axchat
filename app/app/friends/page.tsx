'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card } from '@/components/ui/card'
import { MessageSquare, Plus, Check, X, User } from 'lucide-react'
import { subscribeToFriendRequests } from '@/lib/realtime'

interface Friend {
  id: string
  user_id_1: string
  user_id_2: string
  status: 'pending' | 'accepted' | 'blocked'
  users_1?: {
    id: string
    username: string
    full_name: string
  }
  users_2?: {
    id: string
    username: string
    full_name: string
  }
}

interface DMRoom {
  friendId: string
  friend: {
    id: string
    username: string
    full_name: string
  }
}

export default function FriendsPage() {
  const router = useRouter()
  const supabase = createClient()

  const [currentUser, setCurrentUser] = useState<any>(null)
  const [friends, setFriends] = useState<Friend[]>([])
  const [dmRooms, setDMRooms] = useState<DMRoom[]>([])
  const [pendingRequests, setPendingRequests] = useState<Friend[]>([])
  const [loading, setLoading] = useState(true)
  const [searchUsername, setSearchUsername] = useState('')
  const [isSearching, setIsSearching] = useState(false)
  const [searchResults, setSearchResults] = useState<any[]>([])
  const [showAddFriend, setShowAddFriend] = useState(false)

  useEffect(() => {
    const loadData = async () => {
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

        // Load friends
        const { data: friendsData } = await supabase
          .from('friends')
          .select('*, users_1(id, username, full_name), users_2(id, username, full_name)')
          .or(`user_id_1.eq.${userId},user_id_2.eq.${userId}`)

        if (friendsData) {
          const accepted = friendsData.filter((f) => f.status === 'accepted')
          setFriends(accepted)

          // Create DM rooms for accepted friends
          const rooms: DMRoom[] = accepted.map((f) => {
            const otherUser =
              f.user_id_1 === userId
                ? f.users_2
                : f.users_1

            return {
              friendId: f.id,
              friend: otherUser || { id: '', username: '', full_name: '' },
            }
          })

          setDMRooms(rooms)

          // Get pending friend requests
          const pending = friendsData.filter(
            (f) => f.status === 'pending' && f.user_id_2 === userId
          )
          setPendingRequests(pending)
        }

        // Subscribe to friend request changes
        const unsubscribeFriendRequests = subscribeToFriendRequests(
          userId,
          (newRequest) => {
            toast.info(`New friend request from ${newRequest.users_1?.username || 'someone'}`)
            setPendingRequests((prev) => [...prev, newRequest])
          },
          (updatedRequest) => {
            if (updatedRequest.status === 'accepted') {
              toast.success(`Now friends with ${updatedRequest.users_1?.username || 'user'}!`)
              setPendingRequests((prev) => prev.filter((r) => r.id !== updatedRequest.id))
            }
          }
        )

        return () => {
          unsubscribeFriendRequests()
        }
      } catch (error) {
        console.error('[v0] Error loading friends:', error)
        toast.error('Failed to load friends list')
      } finally {
        setLoading(false)
      }
    }

    loadData()
  }, [supabase])

  const handleSearchUsers = async () => {
    if (!searchUsername.trim()) {
      toast.error('Please enter a username')
      return
    }

    setIsSearching(true)

    try {
      const { data } = await supabase
        .from('users')
        .select('*')
        .ilike('username', `%${searchUsername}%`)
        .limit(10)

      if (data) {
        const results = data.filter((u) => u.id !== currentUser?.id)
        if (results.length === 0) {
          toast.info('No users found')
        }
        setSearchResults(results)
      }
    } catch (error) {
      console.error('[v0] Error searching users:', error)
      toast.error('Failed to search users')
    } finally {
      setIsSearching(false)
    }
  }

  const handleSendFriendRequest = async (recipientId: string) => {
    if (!currentUser) return

    try {
      // Check if already friends
      const { data: existing } = await supabase
        .from('friends')
        .select('id')
        .or(
          `and(user_id_1.eq.${currentUser.id},user_id_2.eq.${recipientId}),and(user_id_1.eq.${recipientId},user_id_2.eq.${currentUser.id})`
        )
        .single()

      if (existing) {
        toast.error('Friend request already exists')
        return
      }

      const { error } = await supabase.from('friends').insert({
        user_id_1: currentUser.id,
        user_id_2: recipientId,
        status: 'pending',
      })

      if (error) throw error

      setSearchResults(searchResults.filter((u) => u.id !== recipientId))
      toast.success('Friend request sent!')
    } catch (error) {
      console.error('[v0] Error sending friend request:', error)
      toast.error('Failed to send friend request')
    }
  }

  const handleAcceptFriendRequest = async (friendshipId: string) => {
    try {
      const { error } = await supabase
        .from('friends')
        .update({ status: 'accepted' })
        .eq('id', friendshipId)

      if (error) throw error

      toast.success('Friend request accepted!')
      setPendingRequests(pendingRequests.filter((r) => r.id !== friendshipId))
    } catch (error) {
      console.error('[v0] Error accepting friend request:', error)
      toast.error('Failed to accept friend request')
    }
  }

  const handleRejectFriendRequest = async (friendshipId: string) => {
    try {
      const { error } = await supabase
        .from('friends')
        .delete()
        .eq('id', friendshipId)

      if (error) throw error

      toast.success('Friend request rejected')
      setPendingRequests(pendingRequests.filter((r) => r.id !== friendshipId))
    } catch (error) {
      console.error('[v0] Error rejecting friend request:', error)
      toast.error('Failed to reject friend request')
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
      </div>
    )
  }

  return (
    <div className="h-full flex flex-col md:flex-row gap-4 p-4 md:p-6">
      {/* Sidebar - Friends list */}
      <div className="w-full md:w-64 bg-slate-800 rounded-lg border border-slate-700 flex flex-col overflow-hidden">
        <div className="p-4 border-b border-slate-700 flex items-center justify-between">
          <h2 className="text-lg font-bold text-white">Friends</h2>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setShowAddFriend(!showAddFriend)}
            className="h-6 w-6 p-0"
          >
            <Plus className="w-4 h-4" />
          </Button>
        </div>

        {/* Add friend form */}
        {showAddFriend && (
          <div className="p-3 border-b border-slate-700 space-y-2">
            <Input
              type="text"
              value={searchUsername}
              onChange={(e) => setSearchUsername(e.target.value)}
              onKeyPress={(e) => {
                if (e.key === 'Enter') handleSearchUsers()
              }}
              placeholder="Search username..."
              className="bg-slate-700 border-slate-600 text-sm"
            />
            <Button
              onClick={handleSearchUsers}
              disabled={isSearching}
              className="w-full h-8 text-sm bg-blue-600 hover:bg-blue-700"
            >
              {isSearching ? 'Searching...' : 'Search'}
            </Button>

            {/* Search results */}
            {searchResults.length > 0 && (
              <div className="mt-2 space-y-1 max-h-40 overflow-y-auto">
                {searchResults.map((user) => (
                  <div
                    key={user.id}
                    className="flex items-center justify-between p-2 bg-slate-700 rounded text-sm"
                  >
                    <span className="text-slate-300 truncate">{user.username}</span>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleSendFriendRequest(user.id)}
                      className="h-6 w-6 p-0"
                    >
                      <Plus className="w-3 h-3" />
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Friend requests */}
        {pendingRequests.length > 0 && (
          <div className="p-3 border-b border-slate-700 space-y-2">
            <p className="text-xs font-semibold text-slate-400 uppercase">Pending</p>
            {pendingRequests.map((req) => {
              const requester = req.users_1 as any
              return (
                <div
                  key={req.id}
                  className="flex items-center justify-between p-2 bg-slate-700/50 rounded text-sm"
                >
                  <span className="text-slate-300 truncate">
                    {requester.username}
                  </span>
                  <div className="flex gap-1">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleAcceptFriendRequest(req.id)}
                      className="h-6 w-6 p-0"
                    >
                      <Check className="w-3 h-3 text-green-400" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleRejectFriendRequest(req.id)}
                      className="h-6 w-6 p-0"
                    >
                      <X className="w-3 h-3 text-red-400" />
                    </Button>
                  </div>
                </div>
              )
            })}
          </div>
        )}

        {/* Friends list */}
        <div className="flex-1 overflow-y-auto p-2">
          {dmRooms.length > 0 ? (
            <div className="space-y-1">
              {dmRooms.map((room) => (
                <Link key={room.friendId} href={`/app/dm/${room.friend.id}`}>
                  <Button
                    variant="ghost"
                    className="w-full justify-start gap-2 text-sm text-slate-300 hover:bg-slate-700"
                  >
                    <MessageSquare className="w-4 h-4 flex-shrink-0" />
                    <span className="truncate">{room.friend.username}</span>
                  </Button>
                </Link>
              ))}
            </div>
          ) : (
            <p className="text-xs text-slate-500 p-2">No friends yet</p>
          )}
        </div>
      </div>

      {/* Main content area */}
      <div className="flex-1 flex items-center justify-center">
        <Card className="bg-slate-800 border-slate-700 p-8 text-center max-w-md">
          <MessageSquare className="w-12 h-12 text-slate-400 mx-auto mb-4" />
          <h2 className="text-xl font-semibold text-white mb-2">Select a Friend</h2>
          <p className="text-slate-400 text-sm">
            Choose a friend from the list to start messaging
          </p>
        </Card>
      </div>
    </div>
  )
}
