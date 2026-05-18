'use client'

import { useState, useEffect, useRef } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card } from '@/components/ui/card'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Plus, X, Music, Image as ImageIcon, ChevronLeft, ChevronRight, Play, Pause, Upload } from 'lucide-react'
import { toast } from 'sonner'

interface Story {
  id: string
  user_id: string
  content: string | null
  media_url: string | null
  media_type: 'image' | 'video' | null
  music_url: string | null
  music_name: string | null
  expires_at: string
  created_at: string
  users?: {
    username: string
    full_name: string
    profile_pic_url: string | null
  }
}

interface UserStories {
  user_id: string
  username: string
  full_name: string
  profile_pic_url: string | null
  stories: Story[]
}

export default function StoriesPage() {
  const router = useRouter()
  const supabase = createClient()
  const fileInputRef = useRef<HTMLInputElement>(null)
  const musicInputRef = useRef<HTMLInputElement>(null)
  const audioRef = useRef<HTMLAudioElement>(null)

  const [userStories, setUserStories] = useState<UserStories[]>([])
  const [loading, setLoading] = useState(true)
  const [showCreateDialog, setShowCreateDialog] = useState(false)
  const [showStoryViewer, setShowStoryViewer] = useState(false)
  const [currentUserIndex, setCurrentUserIndex] = useState(0)
  const [currentStoryIndex, setCurrentStoryIndex] = useState(0)
  const [isPlaying, setIsPlaying] = useState(true)

  // Create story state
  const [storyContent, setStoryContent] = useState('')
  const [selectedImage, setSelectedImage] = useState<File | null>(null)
  const [imagePreview, setImagePreview] = useState<string | null>(null)
  const [selectedMusic, setSelectedMusic] = useState<File | null>(null)
  const [musicName, setMusicName] = useState('')
  const [isCreating, setIsCreating] = useState(false)

  useEffect(() => {
    fetchStories()
  }, [])

  const fetchStories = async () => {
    const userId = localStorage.getItem('user_id')
    if (!userId) {
      router.push('/auth/login')
      return
    }

    // Fetch non-expired stories with user info
    const { data, error } = await supabase
      .from('stories')
      .select('*, users(username, full_name, profile_pic_url)')
      .gt('expires_at', new Date().toISOString())
      .order('created_at', { ascending: false })

    if (!error && data) {
      // Group stories by user
      const grouped = data.reduce((acc: Record<string, UserStories>, story: Story) => {
        if (!acc[story.user_id]) {
          acc[story.user_id] = {
            user_id: story.user_id,
            username: story.users?.username || 'Unknown',
            full_name: story.users?.full_name || 'Unknown',
            profile_pic_url: story.users?.profile_pic_url || null,
            stories: [],
          }
        }
        acc[story.user_id].stories.push(story)
        return acc
      }, {})
      setUserStories(Object.values(grouped))
    }
    setLoading(false)
  }

  const handleImageSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) {
      setSelectedImage(file)
      const reader = new FileReader()
      reader.onloadend = () => {
        setImagePreview(reader.result as string)
      }
      reader.readAsDataURL(file)
    }
  }

  const handleMusicSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) {
      setSelectedMusic(file)
      setMusicName(file.name.replace(/\.[^/.]+$/, ''))
    }
  }

  const handleCreateStory = async () => {
    if (!storyContent && !selectedImage) {
      toast.error('Add some content or an image')
      return
    }

    setIsCreating(true)
    const userId = localStorage.getItem('user_id')
    if (!userId) return

    try {
      let mediaUrl = null
      let musicUrl = null

      // Upload image if selected
      if (selectedImage) {
        const fileName = `story_${userId}_${Date.now()}.${selectedImage.name.split('.').pop()}`
        const { data: uploadData, error: uploadError } = await supabase.storage
          .from('stories')
          .upload(fileName, selectedImage)

        if (uploadError) {
          // If bucket doesn't exist, store as base64 in content
          mediaUrl = imagePreview
        } else {
          const { data: urlData } = supabase.storage.from('stories').getPublicUrl(fileName)
          mediaUrl = urlData.publicUrl
        }
      }

      // Upload music if selected
      if (selectedMusic) {
        const musicFileName = `music_${userId}_${Date.now()}.${selectedMusic.name.split('.').pop()}`
        const { data: musicUpload, error: musicError } = await supabase.storage
          .from('stories')
          .upload(musicFileName, selectedMusic)

        if (!musicError && musicUpload) {
          const { data: musicUrlData } = supabase.storage.from('stories').getPublicUrl(musicFileName)
          musicUrl = musicUrlData.publicUrl
        }
      }

      // Create story
      const { error } = await supabase.from('stories').insert({
        user_id: userId,
        content: storyContent || null,
        media_url: mediaUrl,
        media_type: selectedImage ? 'image' : null,
        music_url: musicUrl,
        music_name: musicName || null,
      })

      if (error) throw error

      toast.success('Story created!')
      setShowCreateDialog(false)
      resetCreateForm()
      fetchStories()
    } catch (error) {
      console.error('Error creating story:', error)
      toast.error('Failed to create story')
    } finally {
      setIsCreating(false)
    }
  }

  const resetCreateForm = () => {
    setStoryContent('')
    setSelectedImage(null)
    setImagePreview(null)
    setSelectedMusic(null)
    setMusicName('')
  }

  const openStoryViewer = (userIndex: number) => {
    setCurrentUserIndex(userIndex)
    setCurrentStoryIndex(0)
    setShowStoryViewer(true)
    setIsPlaying(true)
  }

  const nextStory = () => {
    const currentUser = userStories[currentUserIndex]
    if (currentStoryIndex < currentUser.stories.length - 1) {
      setCurrentStoryIndex((prev) => prev + 1)
    } else if (currentUserIndex < userStories.length - 1) {
      setCurrentUserIndex((prev) => prev + 1)
      setCurrentStoryIndex(0)
    } else {
      setShowStoryViewer(false)
    }
  }

  const prevStory = () => {
    if (currentStoryIndex > 0) {
      setCurrentStoryIndex((prev) => prev - 1)
    } else if (currentUserIndex > 0) {
      setCurrentUserIndex((prev) => prev - 1)
      setCurrentStoryIndex(userStories[currentUserIndex - 1].stories.length - 1)
    }
  }

  const togglePlayPause = () => {
    if (audioRef.current) {
      if (isPlaying) {
        audioRef.current.pause()
      } else {
        audioRef.current.play()
      }
    }
    setIsPlaying(!isPlaying)
  }

  // Auto-advance story
  useEffect(() => {
    if (!showStoryViewer || !isPlaying) return
    const timer = setTimeout(nextStory, 5000)
    return () => clearTimeout(timer)
  }, [showStoryViewer, currentUserIndex, currentStoryIndex, isPlaying])

  // Play music when story changes
  useEffect(() => {
    if (showStoryViewer && audioRef.current) {
      const currentStory = userStories[currentUserIndex]?.stories[currentStoryIndex]
      if (currentStory?.music_url) {
        audioRef.current.src = currentStory.music_url
        if (isPlaying) audioRef.current.play()
      } else {
        audioRef.current.pause()
        audioRef.current.src = ''
      }
    }
  }, [showStoryViewer, currentUserIndex, currentStoryIndex])

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
      </div>
    )
  }

  const currentStory = showStoryViewer
    ? userStories[currentUserIndex]?.stories[currentStoryIndex]
    : null

  return (
    <div className="h-full flex flex-col">
      <div className="h-16 bg-slate-800 border-b border-slate-700 flex items-center justify-between px-6 flex-shrink-0">
        <h1 className="text-lg font-semibold text-white">Stories</h1>
        <Button onClick={() => setShowCreateDialog(true)} size="sm">
          <Plus className="w-4 h-4 mr-2" />
          Add Story
        </Button>
      </div>

      <div className="flex-1 overflow-y-auto p-4">
        {userStories.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-slate-400">
            <ImageIcon className="w-12 h-12 mb-4 opacity-50" />
            <p>No stories yet</p>
            <Button
              variant="outline"
              className="mt-4"
              onClick={() => setShowCreateDialog(true)}
            >
              Create the first story
            </Button>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
            {userStories.map((user, index) => (
              <Card
                key={user.user_id}
                className="aspect-[9/16] relative overflow-hidden cursor-pointer group bg-slate-800 border-slate-700 hover:border-blue-500 transition-colors"
                onClick={() => openStoryViewer(index)}
              >
                {user.stories[0]?.media_url ? (
                  <img
                    src={user.stories[0].media_url}
                    alt=""
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full bg-gradient-to-br from-blue-600 to-purple-600 flex items-center justify-center">
                    <p className="text-white text-sm p-4 text-center line-clamp-4">
                      {user.stories[0]?.content}
                    </p>
                  </div>
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent" />
                <div className="absolute bottom-0 left-0 right-0 p-3">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-full bg-blue-500 flex items-center justify-center ring-2 ring-blue-400">
                      {user.profile_pic_url ? (
                        <img
                          src={user.profile_pic_url}
                          alt=""
                          className="w-full h-full rounded-full object-cover"
                        />
                      ) : (
                        <span className="text-xs text-white font-bold">
                          {user.full_name.charAt(0)}
                        </span>
                      )}
                    </div>
                    <span className="text-white text-sm font-medium truncate">
                      {user.full_name}
                    </span>
                  </div>
                  {user.stories[0]?.music_name && (
                    <div className="flex items-center gap-1 mt-2 text-xs text-slate-300">
                      <Music className="w-3 h-3" />
                      <span className="truncate">{user.stories[0].music_name}</span>
                    </div>
                  )}
                </div>
                <div className="absolute top-2 right-2 bg-black/50 rounded-full px-2 py-1 text-xs text-white">
                  {user.stories.length}
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>

      {/* Create Story Dialog */}
      <Dialog open={showCreateDialog} onOpenChange={setShowCreateDialog}>
        <DialogContent className="bg-slate-800 border-slate-700 max-w-md">
          <DialogHeader>
            <DialogTitle className="text-white">Create Story</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            {imagePreview ? (
              <div className="relative aspect-[9/16] max-h-64 mx-auto">
                <img
                  src={imagePreview}
                  alt="Preview"
                  className="w-full h-full object-cover rounded-lg"
                />
                <Button
                  variant="ghost"
                  size="sm"
                  className="absolute top-2 right-2 bg-black/50"
                  onClick={() => {
                    setSelectedImage(null)
                    setImagePreview(null)
                  }}
                >
                  <X className="w-4 h-4" />
                </Button>
              </div>
            ) : (
              <div
                className="aspect-video bg-slate-700 rounded-lg flex flex-col items-center justify-center cursor-pointer hover:bg-slate-600 transition-colors"
                onClick={() => fileInputRef.current?.click()}
              >
                <Upload className="w-8 h-8 text-slate-400 mb-2" />
                <p className="text-sm text-slate-400">Click to add image</p>
              </div>
            )}

            <Input
              type="text"
              placeholder="Add a caption..."
              value={storyContent}
              onChange={(e) => setStoryContent(e.target.value)}
              className="bg-slate-700 border-slate-600"
            />

            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => musicInputRef.current?.click()}
                className="flex-1"
              >
                <Music className="w-4 h-4 mr-2" />
                {selectedMusic ? musicName : 'Add Music'}
              </Button>
              {selectedMusic && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setSelectedMusic(null)
                    setMusicName('')
                  }}
                >
                  <X className="w-4 h-4" />
                </Button>
              )}
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handleImageSelect}
            />
            <input
              ref={musicInputRef}
              type="file"
              accept="audio/*"
              className="hidden"
              onChange={handleMusicSelect}
            />

            <Button
              onClick={handleCreateStory}
              disabled={isCreating || (!storyContent && !selectedImage)}
              className="w-full"
            >
              {isCreating ? 'Creating...' : 'Share Story'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Story Viewer */}
      {showStoryViewer && currentStory && (
        <div className="fixed inset-0 bg-black z-50 flex items-center justify-center">
          <audio ref={audioRef} loop />
          
          {/* Close button */}
          <Button
            variant="ghost"
            size="sm"
            className="absolute top-4 right-4 text-white z-10"
            onClick={() => setShowStoryViewer(false)}
          >
            <X className="w-6 h-6" />
          </Button>

          {/* Progress bars */}
          <div className="absolute top-4 left-4 right-16 flex gap-1 z-10">
            {userStories[currentUserIndex].stories.map((_, i) => (
              <div
                key={i}
                className="flex-1 h-1 bg-white/30 rounded-full overflow-hidden"
              >
                <div
                  className={`h-full bg-white transition-all ${
                    i < currentStoryIndex
                      ? 'w-full'
                      : i === currentStoryIndex
                      ? 'w-full animate-[progress_5s_linear]'
                      : 'w-0'
                  }`}
                />
              </div>
            ))}
          </div>

          {/* User info */}
          <div className="absolute top-10 left-4 flex items-center gap-3 z-10">
            <div className="w-10 h-10 rounded-full bg-blue-500 flex items-center justify-center">
              {userStories[currentUserIndex].profile_pic_url ? (
                <img
                  src={userStories[currentUserIndex].profile_pic_url!}
                  alt=""
                  className="w-full h-full rounded-full object-cover"
                />
              ) : (
                <span className="text-white font-bold">
                  {userStories[currentUserIndex].full_name.charAt(0)}
                </span>
              )}
            </div>
            <div>
              <p className="text-white font-medium">
                {userStories[currentUserIndex].full_name}
              </p>
              <p className="text-white/70 text-xs">
                @{userStories[currentUserIndex].username}
              </p>
            </div>
          </div>

          {/* Music indicator */}
          {currentStory.music_name && (
            <div className="absolute bottom-20 left-4 flex items-center gap-2 text-white z-10">
              <Music className="w-4 h-4" />
              <span className="text-sm">{currentStory.music_name}</span>
              <Button variant="ghost" size="sm" onClick={togglePlayPause}>
                {isPlaying ? (
                  <Pause className="w-4 h-4" />
                ) : (
                  <Play className="w-4 h-4" />
                )}
              </Button>
            </div>
          )}

          {/* Story content */}
          <div className="w-full max-w-md aspect-[9/16] relative">
            {currentStory.media_url ? (
              <img
                src={currentStory.media_url}
                alt=""
                className="w-full h-full object-contain"
              />
            ) : (
              <div className="w-full h-full bg-gradient-to-br from-blue-600 to-purple-600 flex items-center justify-center">
                <p className="text-white text-2xl p-8 text-center">
                  {currentStory.content}
                </p>
              </div>
            )}
            {currentStory.media_url && currentStory.content && (
              <div className="absolute bottom-4 left-4 right-4 bg-black/50 rounded-lg p-3">
                <p className="text-white text-center">{currentStory.content}</p>
              </div>
            )}
          </div>

          {/* Navigation */}
          <Button
            variant="ghost"
            size="sm"
            className="absolute left-4 top-1/2 -translate-y-1/2 text-white"
            onClick={prevStory}
          >
            <ChevronLeft className="w-8 h-8" />
          </Button>
          <Button
            variant="ghost"
            size="sm"
            className="absolute right-4 top-1/2 -translate-y-1/2 text-white"
            onClick={nextStory}
          >
            <ChevronRight className="w-8 h-8" />
          </Button>
        </div>
      )}

      <style jsx global>{`
        @keyframes progress {
          from {
            width: 0;
          }
          to {
            width: 100%;
          }
        }
      `}</style>
    </div>
  )
}
