'use client'

import { useState } from 'react'
import { Settings, Shield, Bell, Database, Trash2, AlertTriangle, CheckCircle } from 'lucide-react'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { createClient } from '@/lib/supabase/client'

export default function AdminSettingsPage() {
  const [clearing, setClearing] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)

  async function clearTable(table: string, label: string) {
    if (!confirm(`Are you sure you want to delete ALL ${label}? This cannot be undone!`)) return

    setClearing(table)
    const supabase = createClient()
    
    if (table === 'messages') {
      await supabase.from('messages').delete().neq('id', '00000000-0000-0000-0000-000000000000')
    } else if (table === 'conversations') {
      await supabase.from('messages').delete().neq('id', '00000000-0000-0000-0000-000000000000')
      await supabase.from('conversation_members').delete().neq('id', '00000000-0000-0000-0000-000000000000')
      await supabase.from('conversations').delete().neq('id', '00000000-0000-0000-0000-000000000000')
    }

    setClearing(null)
    setSuccess(table)
    setTimeout(() => setSuccess(null), 3000)
  }

  const dangerActions = [
    {
      id: 'messages',
      label: 'Clear All Messages',
      description: 'Delete all messages from all conversations permanently',
      icon: Trash2,
      action: () => clearTable('messages', 'messages')
    },
    {
      id: 'conversations',
      label: 'Clear All Conversations',
      description: 'Delete all conversations, members, and messages permanently',
      icon: Trash2,
      action: () => clearTable('conversations', 'conversations')
    }
  ]

  return (
    <div className="p-8 space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold text-white flex items-center gap-3">
          <Settings className="w-8 h-8 text-slate-400" />
          Admin Settings
        </h1>
        <p className="text-slate-400 mt-1">Configure platform settings and danger zone actions</p>
      </div>

      {/* Admin Info */}
      <Card className="bg-slate-900/50 border-slate-800 p-6">
        <div className="flex items-center gap-4">
          <div className="w-16 h-16 bg-gradient-to-br from-blue-500 to-purple-600 rounded-2xl flex items-center justify-center">
            <Shield className="w-8 h-8 text-white" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-white">Admin Access</h2>
            <p className="text-slate-400">You have full administrative privileges</p>
          </div>
        </div>

        <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="p-4 bg-slate-800/50 rounded-xl">
            <p className="text-sm text-slate-400">Authorized Emails</p>
            <ul className="mt-2 space-y-1">
              <li className="text-white text-sm">anshkumar19zx@gmail.com</li>
              <li className="text-white text-sm">admin@gmail.com</li>
            </ul>
          </div>
          <div className="p-4 bg-slate-800/50 rounded-xl">
            <p className="text-sm text-slate-400">Capabilities</p>
            <ul className="mt-2 space-y-1 text-sm text-slate-300">
              <li>View all users and messages</li>
              <li>Delete any content</li>
              <li>Export all data</li>
              <li>Manage user roles</li>
            </ul>
          </div>
        </div>
      </Card>

      {/* Platform Stats */}
      <Card className="bg-slate-900/50 border-slate-800 p-6">
        <h2 className="text-xl font-bold text-white flex items-center gap-2 mb-4">
          <Database className="w-5 h-5 text-blue-500" />
          Platform Information
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="p-4 bg-slate-800/50 rounded-xl">
            <p className="text-sm text-slate-400">Platform</p>
            <p className="text-lg font-bold text-white mt-1">AXChat</p>
          </div>
          <div className="p-4 bg-slate-800/50 rounded-xl">
            <p className="text-sm text-slate-400">Database</p>
            <p className="text-lg font-bold text-green-400 mt-1">Supabase</p>
          </div>
          <div className="p-4 bg-slate-800/50 rounded-xl">
            <p className="text-sm text-slate-400">Founder</p>
            <p className="text-lg font-bold text-blue-400 mt-1">ANSH9BOSS</p>
          </div>
        </div>
      </Card>

      {/* Notifications */}
      <Card className="bg-slate-900/50 border-slate-800 p-6">
        <h2 className="text-xl font-bold text-white flex items-center gap-2 mb-4">
          <Bell className="w-5 h-5 text-yellow-500" />
          Notifications
        </h2>
        <p className="text-slate-400">Admin notification settings coming soon.</p>
      </Card>

      {/* Danger Zone */}
      <Card className="bg-red-500/5 border-red-500/30 p-6">
        <div className="flex items-center gap-3 mb-6">
          <AlertTriangle className="w-6 h-6 text-red-500" />
          <h2 className="text-xl font-bold text-red-400">Danger Zone</h2>
        </div>
        <p className="text-slate-400 mb-6">
          These actions are irreversible. Please be certain before proceeding.
        </p>

        <div className="space-y-4">
          {dangerActions.map((action) => (
            <div
              key={action.id}
              className="flex items-center justify-between p-4 bg-slate-900/50 rounded-xl border border-red-500/20"
            >
              <div>
                <p className="text-white font-medium">{action.label}</p>
                <p className="text-slate-400 text-sm">{action.description}</p>
              </div>
              <Button
                onClick={action.action}
                disabled={clearing === action.id}
                className="bg-red-500/20 text-red-400 hover:bg-red-500/30 border border-red-500/30"
              >
                {clearing === action.id ? (
                  <div className="w-4 h-4 border-2 border-red-400/30 border-t-red-400 rounded-full animate-spin mr-2" />
                ) : success === action.id ? (
                  <CheckCircle className="w-4 h-4 mr-2 text-green-400" />
                ) : (
                  <action.icon className="w-4 h-4 mr-2" />
                )}
                {success === action.id ? 'Cleared!' : 'Execute'}
              </Button>
            </div>
          ))}
        </div>
      </Card>

      {/* Footer */}
      <div className="text-center pt-4">
        <p className="text-slate-500 text-sm">
          Founded by <span className="text-blue-400 font-medium">ANSH9BOSS</span>
        </p>
      </div>
    </div>
  )
}
