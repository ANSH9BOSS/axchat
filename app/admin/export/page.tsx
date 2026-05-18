'use client'

import { useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { Download, FileJson, FileSpreadsheet, Database, CheckCircle, Loader2 } from 'lucide-react'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'

interface ExportOption {
  id: string
  label: string
  description: string
  icon: typeof FileJson
  table: string
  color: string
}

const exportOptions: ExportOption[] = [
  {
    id: 'users',
    label: 'Users Data',
    description: 'Export all user accounts, profiles, and status',
    icon: Database,
    table: 'users',
    color: 'from-blue-500 to-cyan-500'
  },
  {
    id: 'messages',
    label: 'Messages Data',
    description: 'Export all messages across conversations',
    icon: FileSpreadsheet,
    table: 'messages',
    color: 'from-purple-500 to-pink-500'
  },
  {
    id: 'conversations',
    label: 'Conversations Data',
    description: 'Export all conversation metadata',
    icon: FileJson,
    table: 'conversations',
    color: 'from-green-500 to-emerald-500'
  },
  {
    id: 'members',
    label: 'Conversation Members',
    description: 'Export member associations',
    icon: Database,
    table: 'conversation_members',
    color: 'from-orange-500 to-amber-500'
  }
]

export default function AdminExportPage() {
  const [exporting, setExporting] = useState<string | null>(null)
  const [completed, setCompleted] = useState<string[]>([])

  async function exportData(option: ExportOption, format: 'csv' | 'json') {
    setExporting(option.id)

    const supabase = createClient()
    const { data } = await supabase.from(option.table).select('*')

    if (!data) {
      setExporting(null)
      return
    }

    let content: string
    let mimeType: string
    let extension: string

    if (format === 'json') {
      content = JSON.stringify(data, null, 2)
      mimeType = 'application/json'
      extension = 'json'
    } else {
      const headers = Object.keys(data[0] || {})
      const rows = data.map(row => 
        headers.map(h => {
          const val = row[h]
          if (typeof val === 'string' && (val.includes(',') || val.includes('"') || val.includes('\n'))) {
            return `"${val.replace(/"/g, '""')}"`
          }
          return val
        }).join(',')
      )
      content = [headers.join(','), ...rows].join('\n')
      mimeType = 'text/csv'
      extension = 'csv'
    }

    const blob = new Blob([content], { type: mimeType })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `axchat-${option.table}-${new Date().toISOString().split('T')[0]}.${extension}`
    a.click()
    URL.revokeObjectURL(url)

    setExporting(null)
    setCompleted([...completed, `${option.id}-${format}`])
  }

  async function exportAll() {
    setExporting('all')

    const supabase = createClient()
    const [users, messages, conversations, members] = await Promise.all([
      supabase.from('users').select('*'),
      supabase.from('messages').select('*'),
      supabase.from('conversations').select('*'),
      supabase.from('conversation_members').select('*')
    ])

    const fullExport = {
      exported_at: new Date().toISOString(),
      users: users.data || [],
      messages: messages.data || [],
      conversations: conversations.data || [],
      conversation_members: members.data || []
    }

    const content = JSON.stringify(fullExport, null, 2)
    const blob = new Blob([content], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `axchat-full-export-${new Date().toISOString().split('T')[0]}.json`
    a.click()
    URL.revokeObjectURL(url)

    setExporting(null)
    setCompleted([...completed, 'all'])
  }

  return (
    <div className="p-8 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-white flex items-center gap-3">
            <Download className="w-8 h-8 text-cyan-500" />
            Data Export
          </h1>
          <p className="text-slate-400 mt-1">Download all platform data in various formats</p>
        </div>
        <Button
          onClick={exportAll}
          disabled={exporting === 'all'}
          className="bg-gradient-to-r from-cyan-500 to-blue-600 hover:opacity-90"
        >
          {exporting === 'all' ? (
            <Loader2 className="w-4 h-4 mr-2 animate-spin" />
          ) : (
            <Download className="w-4 h-4 mr-2" />
          )}
          Export Everything
        </Button>
      </div>

      {/* Full Export Card */}
      <Card className="bg-gradient-to-r from-cyan-500/10 to-blue-500/10 border-cyan-500/30 p-6">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-xl font-bold text-white">Complete Database Export</h2>
            <p className="text-slate-400 mt-1">
              Download all users, messages, conversations, and members in a single JSON file
            </p>
          </div>
          {completed.includes('all') && (
            <div className="flex items-center gap-2 text-green-400">
              <CheckCircle className="w-5 h-5" />
              <span className="text-sm font-medium">Downloaded</span>
            </div>
          )}
        </div>
      </Card>

      {/* Export Options Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {exportOptions.map((option) => (
          <Card key={option.id} className="bg-slate-900/50 border-slate-800 p-6 hover:border-slate-700 transition-colors">
            <div className="flex items-start gap-4">
              <div className={`w-12 h-12 rounded-xl bg-gradient-to-br ${option.color} flex items-center justify-center shadow-lg`}>
                <option.icon className="w-6 h-6 text-white" />
              </div>
              <div className="flex-1">
                <h3 className="text-lg font-semibold text-white">{option.label}</h3>
                <p className="text-slate-400 text-sm mt-1">{option.description}</p>
                
                <div className="flex gap-3 mt-4">
                  <Button
                    onClick={() => exportData(option, 'csv')}
                    disabled={exporting === option.id}
                    variant="outline"
                    className="flex-1 border-slate-700 text-slate-300 hover:bg-slate-800"
                  >
                    {exporting === option.id ? (
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    ) : (
                      <FileSpreadsheet className="w-4 h-4 mr-2" />
                    )}
                    CSV
                    {completed.includes(`${option.id}-csv`) && (
                      <CheckCircle className="w-4 h-4 ml-2 text-green-400" />
                    )}
                  </Button>
                  <Button
                    onClick={() => exportData(option, 'json')}
                    disabled={exporting === option.id}
                    variant="outline"
                    className="flex-1 border-slate-700 text-slate-300 hover:bg-slate-800"
                  >
                    {exporting === option.id ? (
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    ) : (
                      <FileJson className="w-4 h-4 mr-2" />
                    )}
                    JSON
                    {completed.includes(`${option.id}-json`) && (
                      <CheckCircle className="w-4 h-4 ml-2 text-green-400" />
                    )}
                  </Button>
                </div>
              </div>
            </div>
          </Card>
        ))}
      </div>

      {/* Info Card */}
      <Card className="bg-slate-900/50 border-slate-800 p-6">
        <h3 className="text-lg font-semibold text-white mb-4">Export Information</h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 text-sm">
          <div>
            <p className="text-slate-400 font-medium mb-2">CSV Format</p>
            <p className="text-slate-500">Best for spreadsheets and data analysis tools like Excel or Google Sheets.</p>
          </div>
          <div>
            <p className="text-slate-400 font-medium mb-2">JSON Format</p>
            <p className="text-slate-500">Best for developers and importing into other systems or databases.</p>
          </div>
          <div>
            <p className="text-slate-400 font-medium mb-2">Full Export</p>
            <p className="text-slate-500">Contains all tables in a single structured JSON file for complete backup.</p>
          </div>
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
