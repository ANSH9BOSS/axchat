'use client'

import { useState, useEffect } from 'react'
import { useTheme } from 'next-themes'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card } from '@/components/ui/card'
import { authClient } from '@/lib/auth'
import { Moon, Sun } from 'lucide-react'

export default function SettingsPage() {
  const router = useRouter()
  const { theme, setTheme } = useTheme()
  const supabase = createClient()
  const [user, setUser] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [isEditing, setIsEditing] = useState(false)
  const [fullName, setFullName] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [isSaving, setIsSaving] = useState(false)

  useEffect(() => {
    const loadUser = async () => {
      const userId = localStorage.getItem('user_id')
      if (!userId) {
        router.push('/auth/login')
        return
      }

      const { data, error } = await supabase
        .from('users')
        .select('*')
        .eq('id', userId)
        .single()

      if (!error && data) {
        setUser(data)
        setFullName(data.full_name)
      }
      setLoading(false)
    }

    loadUser()
  }, [router, supabase])

  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setSuccess('')
    setIsSaving(true)

    try {
      const userId = localStorage.getItem('user_id')
      if (!userId) return

      // Update full name
      if (fullName !== user.full_name) {
        const { error: updateError } = await supabase
          .from('users')
          .update({ full_name: fullName })
          .eq('id', userId)

        if (updateError) throw updateError

        setUser({ ...user, full_name: fullName })
      }

      // Update password if provided
      if (newPassword) {
        if (newPassword !== confirmPassword) {
          throw new Error('Passwords do not match')
        }

        if (newPassword.length < 6) {
          throw new Error('Password must be at least 6 characters')
        }

        const bcrypt = require('bcryptjs')
        const passwordHash = await bcrypt.hash(newPassword, 10)

        const { error: pwError } = await supabase
          .from('users')
          .update({ password_hash: passwordHash })
          .eq('id', userId)

        if (pwError) throw pwError

        setNewPassword('')
        setConfirmPassword('')
      }

      setSuccess('Profile updated successfully')
      setIsEditing(false)
    } catch (err: any) {
      setError(err.message || 'Failed to update profile')
    } finally {
      setIsSaving(false)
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
    <div className="max-w-2xl mx-auto p-4 md:p-8 space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-white mb-2">Settings</h1>
        <p className="text-slate-400">Manage your account and preferences</p>
      </div>

      {/* Theme Settings */}
      <Card className="bg-slate-800 border-slate-700">
        <div className="p-6">
          <h2 className="text-xl font-semibold text-white mb-4">Appearance</h2>

          <div className="flex items-center justify-between p-4 bg-slate-700/50 rounded-lg border border-slate-600">
            <div className="flex items-center gap-3">
              {theme === 'dark' ? (
                <Moon className="w-5 h-5 text-slate-400" />
              ) : (
                <Sun className="w-5 h-5 text-slate-400" />
              )}
              <div>
                <p className="font-medium text-white">Dark Mode</p>
                <p className="text-sm text-slate-400">
                  {theme === 'dark' ? 'Enabled' : 'Disabled'}
                </p>
              </div>
            </div>

            <Button
              variant="outline"
              onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
              className="border-slate-600"
            >
              {theme === 'dark' ? 'Use Light' : 'Use Dark'}
            </Button>
          </div>
        </div>
      </Card>

      {/* Profile Settings */}
      <Card className="bg-slate-800 border-slate-700">
        <div className="p-6">
          <h2 className="text-xl font-semibold text-white mb-4">Profile</h2>

          {success && (
            <div className="mb-4 p-3 bg-green-500/10 border border-green-500/50 rounded text-green-400 text-sm">
              {success}
            </div>
          )}

          {error && (
            <div className="mb-4 p-3 bg-red-500/10 border border-red-500/50 rounded text-red-400 text-sm">
              {error}
            </div>
          )}

          {!isEditing ? (
            <div className="space-y-4">
              <div>
                <p className="text-sm text-slate-400">Username</p>
                <p className="font-medium text-white">{user?.username}</p>
              </div>

              <div>
                <p className="text-sm text-slate-400">Full Name</p>
                <p className="font-medium text-white">{user?.full_name}</p>
              </div>

              <Button
                onClick={() => setIsEditing(true)}
                className="mt-4 bg-blue-600 hover:bg-blue-700"
              >
                Edit Profile
              </Button>
            </div>
          ) : (
            <form onSubmit={handleUpdateProfile} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-300 mb-1">
                  Full Name
                </label>
                <Input
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="bg-slate-700 border-slate-600"
                  disabled={isSaving}
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-300 mb-1">
                  New Password (optional)
                </label>
                <Input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Leave blank to keep current"
                  className="bg-slate-700 border-slate-600"
                  disabled={isSaving}
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-300 mb-1">
                  Confirm Password
                </label>
                <Input
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Confirm new password"
                  className="bg-slate-700 border-slate-600"
                  disabled={isSaving}
                />
              </div>

              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => {
                    setIsEditing(false)
                    setFullName(user?.full_name)
                    setNewPassword('')
                    setConfirmPassword('')
                  }}
                  disabled={isSaving}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={isSaving}
                  className="bg-blue-600 hover:bg-blue-700"
                >
                  {isSaving ? 'Saving...' : 'Save Changes'}
                </Button>
              </div>
            </form>
          )}
        </div>
      </Card>
    </div>
  )
}
