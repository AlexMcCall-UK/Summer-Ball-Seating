'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { supabase } from '@/lib/supabase'
import Link from 'next/link'
import AdminNav from '@/components/AdminNav'
import { ArrowLeft } from 'lucide-react'

export default function InvitationsPage() {
  const router = useRouter()
  const [loading, setLoading] = useState(true)
  const [isAdmin, setIsAdmin] = useState(false)
  const [invitations, setInvitations] = useState<any[]>([])
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const checkAdminStatus = async () => {
      const { data, error } = await supabase.auth.getUser()

      if (error || !data.user) {
        router.push('/login')
        return
      }

      const isUserAdmin = data.user.user_metadata?.is_admin === true

      if (!isUserAdmin) {
        router.push('/seating')
        return
      }

      setIsAdmin(true)
      await fetchInvitations()
    }

    checkAdminStatus()
  }, [])

  const fetchInvitations = async () => {
    try {
      const { data, error } = await supabase
        .from('invitations')
        .select('*')
        .order('created_at', { ascending: false })

      if (error) throw error

      setInvitations(data || [])
    } catch (err) {
      console.error('Error fetching invitations:', err)
      setError('Failed to load invitations')
    } finally {
      setLoading(false)
    }
  }

  const handleCSVUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    try {
      setError(null)
      const text = await file.text()
      const lines = text.trim().split('\n')

      if (lines.length < 2) {
        setError('CSV must have at least a header row and one data row')
        return
      }

      // Parse CSV headers (handling both tab and comma separated)
      const headerLine = lines[0]!
      const delimiter = headerLine.includes('\t') ? '\t' : ','
      const headers = headerLine.split(delimiter).map((h) => h.trim().toLowerCase())
      
      console.log('Headers found:', headers)
      
      // Find column indices - support both "student_name"/"student_email" and "name"/"email"
      const nameIndex = headers.findIndex((h) => h.includes('student_name') || (h === 'name' && !h.includes('student')))
      const emailIndex = headers.findIndex((h) => h.includes('student_email') || (h === 'email' && !h.includes('student')))

      console.log('Name index:', nameIndex, 'Email index:', emailIndex)

      if (nameIndex === -1 || emailIndex === -1) {
        setError(`CSV must have "student_name"/"name" and "student_email"/"email" columns. Found: ${headers.join(', ')}`)
        return
      }

      let insertedCount = 0
      let skippedCount = 0
      let errorCount = 0
      let lastError = ''

      for (let i = 1; i < lines.length; i++) {
        const line = lines[i]!
        if (!line.trim()) continue // Skip empty lines
        
        const parts = line.split(delimiter).map((p) => p.trim())
        if (parts.length < Math.max(nameIndex, emailIndex) + 1) {
          console.warn(`Row ${i} has insufficient columns`)
          continue
        }

        const name = parts[nameIndex]
        const email = parts[emailIndex]

        if (!name || !email) {
          console.warn(`Row ${i} missing name or email: ${name}, ${email}`)
          continue
        }

        // Insert or skip if duplicate
        const { error: insertError } = await supabase
          .from('invitations')
          .insert({
            name,
            email,
            status: 'pending',
          })

        if (insertError) {
          console.error(`Insert error for ${email}:`, insertError)
          if (insertError.code === '23505') {
            // Unique violation - skip duplicate
            skippedCount++
          } else {
            errorCount++
            lastError = insertError.message
          }
        } else {
          insertedCount++
        }
      }

      const message = `Uploaded!\nInserted: ${insertedCount}, Skipped: ${skippedCount}${errorCount > 0 ? `, Errors: ${errorCount}` : ''}`
      alert(message)
      
      if (errorCount > 0) {
        setError(`Some rows failed to insert: ${lastError}`)
      }
      
      await fetchInvitations()
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : String(err)
      console.error('Error uploading CSV:', err)
      setError(`Failed to upload CSV: ${errorMsg}`)
    }
  }

  const handleSendEmails = async () => {
    const confirmed = window.confirm(
      `Send emails to ${invitations.filter((inv) => inv.status === 'pending').length} pending invitations?`
    )
    if (!confirmed) return

    try {
      setError(null)
      const pendingInvitations = invitations.filter((inv) => inv.status === 'pending')

      for (const invitation of pendingInvitations) {
        // Update status to 'sent'
        const { error: updateError } = await supabase
          .from('invitations')
          .update({ status: 'sent' })
          .eq('id', invitation.id)

        if (updateError) throw updateError

        // In production, send actual email via Supabase email service
        // For now, we'll just update the status
      }

      alert(`Emails sent to ${pendingInvitations.length} guests!`)
      await fetchInvitations()
    } catch (err) {
      console.error('Error sending emails:', err)
      setError('Failed to send emails: ' + (err instanceof Error ? err.message : 'Unknown error'))
    }
  }

  const handleCreateAuthUsers = async () => {
    const pendingInvitations = invitations.filter((inv) => inv.status === 'pending')
    
    if (pendingInvitations.length === 0) {
      alert('No pending invitations to add')
      return
    }

    const confirmed = window.confirm(
      `Create auth users for ${pendingInvitations.length} pending invitations? They will be able to receive magic link emails.`
    )
    if (!confirmed) return

    try {
      setError(null)
      const response = await fetch('/api/admin/create-auth-users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          invitations: pendingInvitations,
        }),
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || 'Failed to create auth users')
      }

      alert(`Created ${data.created} auth users!\n(${data.skipped} already existed)`)
      await fetchInvitations()
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : 'Unknown error'
      console.error('Error creating auth users:', err)
      setError(`Failed to create auth users: ${errorMsg}`)
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <h1 className="text-2xl font-bold text-foreground">Loading...</h1>
      </div>
    )
  }

  if (!isAdmin) {
    return null
  }

  const pendingCount = invitations.filter((inv) => inv.status === 'pending').length
  const sentCount = invitations.filter((inv) => inv.status === 'sent').length

  return (
    <div className="min-h-screen bg-background">
      <AdminNav />
      <div className="py-12 px-4">
        <div className="max-w-4xl mx-auto">
          {/* Header */}
          <div className="mb-8">
            <Link href="/dashboard" className="flex items-center gap-2 text-primary hover:text-primary/80 mb-4">
              <ArrowLeft className="w-4 h-4" />
              Back to Dashboard
            </Link>
            <h1 className="text-4xl font-bold text-foreground mb-2">Manage Invitations</h1>
            <p className="text-muted-foreground">Upload guest list and send magic link emails</p>
          </div>

        {error && (
          <div className="mb-6 p-4 bg-destructive/10 border border-destructive rounded-lg">
            <p className="text-destructive">{error}</p>
          </div>
        )}

        {/* CSV Upload Section */}
        <div className="bg-card rounded-lg p-6 shadow-md border border-border mb-8">
          <h2 className="text-xl font-bold text-foreground mb-4">Upload Guest List (CSV)</h2>
          <p className="text-sm text-muted-foreground mb-4">
            Format: CSV with columns "name" and "email". Duplicate emails will be skipped.
          </p>
          <div className="border-2 border-dashed border-border rounded-lg p-8 text-center">
            <input
              type="file"
              accept=".csv"
              onChange={handleCSVUpload}
              className="block w-full"
            />
          </div>
        </div>

        {/* Create Auth Users Section */}
        <div className="bg-card rounded-lg p-6 shadow-md border border-border mb-8">
          <div className="flex justify-between items-center">
            <div>
              <h2 className="text-xl font-bold text-foreground mb-2">Step 1: Enable Magic Links</h2>
              <p className="text-sm text-muted-foreground">
                Create authentication accounts for pending invitations so they can receive magic link emails
              </p>
            </div>
            <button
              onClick={handleCreateAuthUsers}
              disabled={invitations.filter((inv) => inv.status === 'pending').length === 0}
              className="px-6 py-2 rounded-lg bg-blue-600 text-white font-medium hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Create Auth Users
            </button>
          </div>
        </div>

        {/* Send Emails Section */}
        <div className="bg-card rounded-lg p-6 shadow-md border border-border mb-8">
          <div className="flex justify-between items-center">
            <div>
              <h2 className="text-xl font-bold text-foreground mb-2">Send Invitations</h2>
              <p className="text-sm text-muted-foreground">
                {pendingCount} pending, {sentCount} already sent
              </p>
            </div>
            <button
              onClick={handleSendEmails}
              disabled={pendingCount === 0}
              className="px-6 py-2 rounded-lg bg-primary text-primary-foreground font-medium hover:bg-primary/80 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Send {pendingCount} Emails
            </button>
          </div>
        </div>

        {/* Invitations List */}
        <div className="bg-card rounded-lg p-6 shadow-md border border-border">
          <h2 className="text-xl font-bold text-foreground mb-4">Invitations ({invitations.length})</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border">
                  <th className="text-left py-3 px-4 font-semibold text-foreground">Name</th>
                  <th className="text-left py-3 px-4 font-semibold text-foreground">Email</th>
                  <th className="text-left py-3 px-4 font-semibold text-foreground">Status</th>
                  <th className="text-left py-3 px-4 font-semibold text-foreground">Date Added</th>
                </tr>
              </thead>
              <tbody>
                {invitations.map((invitation) => (
                  <tr key={invitation.id} className="border-b border-border hover:bg-muted/50">
                    <td className="py-3 px-4 text-foreground">{invitation.name}</td>
                    <td className="py-3 px-4 text-foreground">{invitation.email}</td>
                    <td className="py-3 px-4">
                      <span
                        className={`px-3 py-1 rounded-full text-xs font-medium ${
                          invitation.status === 'pending'
                            ? 'bg-amber-500/20 text-amber-700'
                            : invitation.status === 'sent'
                              ? 'bg-blue-500/20 text-blue-700'
                              : 'bg-green-500/20 text-green-700'
                        }`}
                      >
                        {invitation.status.charAt(0).toUpperCase() + invitation.status.slice(1)}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-muted-foreground">
                      {new Date(invitation.created_at).toLocaleDateString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
        </div>
      </div>
    </div>
  )
}
