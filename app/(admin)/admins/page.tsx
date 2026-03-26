'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { supabase } from '@/lib/supabase'
import AdminNav from '@/components/AdminNav'
import { Shield, Plus, Trash2, ArrowLeft } from 'lucide-react'
import Link from 'next/link'

interface Admin {
  id: string
  email: string
  created_at: string
}

export default function AdminsPage() {
  const router = useRouter()
  const [loading, setLoading] = useState(true)
  const [isAdmin, setIsAdmin] = useState(false)
  const [admins, setAdmins] = useState<Admin[]>([])
  const [error, setError] = useState<string | null>(null)
  const [newAdminEmail, setNewAdminEmail] = useState('')
  const [adding, setAdding] = useState(false)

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
      await fetchAdmins()
    }

    checkAdminStatus()
  }, [])

  const fetchAdmins = async () => {
    try {
      setLoading(true)
      const res = await fetch('/api/admin/manage-admins')
      const data = await res.json()

      if (!res.ok) {
        throw new Error(data.error || 'Failed to fetch admins')
      }

      setAdmins(data.admins || [])
    } catch (err) {
      console.error('Error fetching admins:', err)
      setError(err instanceof Error ? err.message : 'Failed to load admins')
    } finally {
      setLoading(false)
    }
  }

  const handleAddAdmin = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!newAdminEmail.trim()) {
      setError('Please enter an email address')
      return
    }

    try {
      setAdding(true)
      setError(null)

      const res = await fetch('/api/admin/manage-admins', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'make-admin',
          email: newAdminEmail,
        }),
      })

      const data = await res.json()

      if (!res.ok) {
        throw new Error(data.error || 'Failed to add admin')
      }

      alert(`${newAdminEmail} is now an admin!`)
      setNewAdminEmail('')
      await fetchAdmins()
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : 'Unknown error'
      setError(errorMsg)
      console.error('Error adding admin:', err)
    } finally {
      setAdding(false)
    }
  }

  const handleRemoveAdmin = async (email: string) => {
    const confirmed = window.confirm(
      `Are you sure you want to remove admin privileges from ${email}?`
    )
    if (!confirmed) return

    try {
      setError(null)

      const res = await fetch('/api/admin/manage-admins', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'remove-admin',
          email,
        }),
      })

      const data = await res.json()

      if (!res.ok) {
        throw new Error(data.error || 'Failed to remove admin')
      }

      alert(`${email} is no longer an admin`)
      await fetchAdmins()
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : 'Unknown error'
      setError(errorMsg)
      console.error('Error removing admin:', err)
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
            <div className="flex items-center gap-3 mb-2">
              <Shield className="w-8 h-8 text-primary" />
              <h1 className="text-4xl font-bold text-foreground">Manage Admins</h1>
            </div>
            <p className="text-muted-foreground">Add or remove administrator privileges</p>
          </div>

          {error && (
            <div className="mb-6 p-4 bg-destructive/10 border border-destructive rounded-lg">
              <p className="text-destructive">{error}</p>
            </div>
          )}

          {/* Add Admin Form */}
          <div className="bg-card rounded-lg p-6 shadow-md border border-border mb-8">
            <h2 className="text-xl font-bold text-foreground mb-4">Add New Admin</h2>
            <form onSubmit={handleAddAdmin} className="flex gap-3">
              <input
                type="email"
                placeholder="Enter email address"
                value={newAdminEmail}
                onChange={(e) => setNewAdminEmail(e.target.value)}
                className="flex-1 px-4 py-2 rounded-lg border border-border bg-background text-foreground placeholder-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary"
              />
              <button
                type="submit"
                disabled={adding}
                className="flex items-center gap-2 px-6 py-2 rounded-lg bg-primary text-primary-foreground font-medium hover:bg-primary/80 disabled:opacity-50 disabled:cursor-not-allowed transition"
              >
                <Plus className="w-4 h-4" />
                {adding ? 'Adding...' : 'Add Admin'}
              </button>
            </form>
          </div>

          {/* Admins List */}
          <div className="bg-card rounded-lg shadow-md border border-border overflow-hidden">
            <div className="p-6 border-b border-border">
              <h2 className="text-xl font-bold text-foreground">Current Admins ({admins.length})</h2>
            </div>

            {admins.length === 0 ? (
              <div className="p-6 text-center text-muted-foreground">
                No admins found
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border bg-muted/50">
                      <th className="text-left py-3 px-6 font-semibold text-foreground">Email</th>
                      <th className="text-left py-3 px-6 font-semibold text-foreground">Added</th>
                      <th className="text-right py-3 px-6 font-semibold text-foreground">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {admins.map((admin) => (
                      <tr key={admin.id} className="border-b border-border hover:bg-muted/30 transition">
                        <td className="py-4 px-6 text-foreground font-medium">{admin.email}</td>
                        <td className="py-4 px-6 text-muted-foreground text-sm">
                          {new Date(admin.created_at).toLocaleDateString()}
                        </td>
                        <td className="py-4 px-6 text-right">
                          <button
                            onClick={() => handleRemoveAdmin(admin.email)}
                            className="flex items-center gap-2 px-3 py-1 rounded-lg bg-destructive/10 hover:bg-destructive/20 text-destructive font-medium transition text-sm ml-auto"
                          >
                            <Trash2 className="w-4 h-4" />
                            Remove
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Info */}
          <div className="mt-8 p-4 bg-blue-500/10 border border-blue-500/50 rounded-lg">
            <p className="text-sm text-blue-700">
              💡 <strong>Note:</strong> Admin users can upload invitations, manage guests, lock selections, and delete data. Make sure you only add trusted team members.
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
