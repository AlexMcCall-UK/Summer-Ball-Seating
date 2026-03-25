'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { supabase } from '@/lib/supabase'
import Link from 'next/link'
import AdminNav from '@/components/AdminNav'
import { ArrowLeft } from 'lucide-react'
import { Guests } from '@/lib/types'

export default function GuestsPage() {
  const router = useRouter()
  const [loading, setLoading] = useState(true)
  const [isAdmin, setIsAdmin] = useState(false)
  const [guests, setGuests] = useState<Guests[]>([])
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
      await fetchGuests()
    }

    checkAdminStatus()
  }, [])

  const fetchGuests = async () => {
    try {
      const { data, error } = await supabase
        .from('guests')
        .select('*')
        .order('created_at', { ascending: false })

      if (error) throw error

      setGuests(data || [])
    } catch (err) {
      console.error('Error fetching guests:', err)
      setError('Failed to load guests')
    } finally {
      setLoading(false)
    }
  }

  const deleteGuest = async (guestId: string) => {
    const confirmed = window.confirm('Are you sure you want to delete this guest?')
    if (!confirmed) return

    try {
      const { error } = await supabase.from('guests').delete().eq('id', guestId)

      if (error) throw error

      alert('Guest deleted successfully!')
      await fetchGuests()
    } catch (err) {
      console.error('Error deleting guest:', err)
      alert('Failed to delete guest: ' + (err instanceof Error ? err.message : 'Unknown error'))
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
        <div className="max-w-6xl mx-auto">
          {/* Header */}
          <div className="mb-8">
            <Link href="/dashboard" className="flex items-center gap-2 text-primary hover:text-primary/80 mb-4">
              <ArrowLeft className="w-4 h-4" />
              Back to Dashboard
            </Link>
            <h1 className="text-4xl font-bold text-foreground mb-2">All Guests</h1>
            <p className="text-muted-foreground">View and manage guest information</p>
          </div>

          {error && (
            <div className="mb-6 p-4 bg-destructive/10 border border-destructive rounded-lg">
              <p className="text-destructive">{error}</p>
            </div>
          )}

          {/* Summary */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
            <div className="bg-card rounded-lg p-4 border border-border">
              <p className="text-sm text-muted-foreground">Total Guests</p>
              <p className="text-3xl font-bold text-foreground">{guests.length}</p>
            </div>
            <div className="bg-card rounded-lg p-4 border border-border">
              <p className="text-sm text-muted-foreground">With Seats</p>
              <p className="text-3xl font-bold text-green-500">{guests.filter((g) => g.seat_id).length}</p>
            </div>
            <div className="bg-card rounded-lg p-4 border border-border">
              <p className="text-sm text-muted-foreground">Without Seats</p>
              <p className="text-3xl font-bold text-amber-500">{guests.filter((g) => !g.seat_id).length}</p>
            </div>
          </div>

          {/* Guests Table */}
          <div className="bg-card rounded-lg shadow-md border border-border overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border bg-muted/50">
                    <th className="text-left py-3 px-4 font-semibold text-foreground">Name</th>
                    <th className="text-left py-3 px-4 font-semibold text-foreground">Place Card Name</th>
                    <th className="text-left py-3 px-4 font-semibold text-foreground">Dietary</th>
                    <th className="text-left py-3 px-4 font-semibold text-foreground">Alcohol</th>
                    <th className="text-left py-3 px-4 font-semibold text-foreground">Seat</th>
                    <th className="text-left py-3 px-4 font-semibold text-foreground">Locked</th>
                    <th className="text-left py-3 px-4 font-semibold text-foreground">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {guests.map((guest) => (
                    <tr key={guest.id} className="border-b border-border hover:bg-muted/30 transition">
                      <td className="py-3 px-4 text-foreground font-medium">{guest.name}</td>
                      <td className="py-3 px-4 text-foreground">{guest.place_card_name}</td>
                      <td className="py-3 px-4 text-foreground text-sm">
                        {guest.dietary_requirement}
                        {guest.dietary_other && ` (${guest.dietary_other})`}
                      </td>
                      <td className="py-3 px-4 text-foreground text-sm">{guest.alcohol_preference}</td>
                      <td className="py-3 px-4">
                        {guest.seat_id ? (
                          <span className="px-2 py-1 bg-green-500/20 text-green-700 rounded text-xs font-medium">
                            Assigned
                          </span>
                        ) : (
                          <span className="px-2 py-1 bg-amber-500/20 text-amber-700 rounded text-xs font-medium">
                            Unassigned
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        {guest.is_locked ? (
                          <span className="px-2 py-1 bg-blue-500/20 text-blue-700 rounded text-xs font-medium">
                            Locked
                          </span>
                        ) : (
                          <span className="px-2 py-1 bg-gray-500/20 text-gray-700 rounded text-xs font-medium">
                            Open
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <button
                          onClick={() => deleteGuest(guest.id)}
                          className="text-destructive hover:text-destructive/80 text-xs font-medium"
                        >
                          Delete
                        </button>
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
