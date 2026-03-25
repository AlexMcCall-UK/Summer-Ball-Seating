'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { supabase } from '@/lib/supabase'
import Link from 'next/link'
import AdminNav from '@/components/AdminNav'
import { ArrowLeft, Download } from 'lucide-react'
import { Guests } from '@/lib/types'

export default function ExportPage() {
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

  const downloadCSV = () => {
    if (guests.length === 0) {
      alert('No guests to export')
      return
    }

    // CSV headers
    const headers = [
      'Name',
      'Place Card Name',
      'Dietary Requirement',
      'Dietary Other',
      'Alcohol Preference',
      'Seat Assigned',
      'Locked',
      'Created Date',
    ]

    // CSV rows
    const rows = guests.map((guest) => [
      `"${guest.name}"`,
      `"${guest.place_card_name}"`,
      `"${guest.dietary_requirement}"`,
      `"${guest.dietary_other || ''}"`,
      `"${guest.alcohol_preference}"`,
      guest.seat_id ? 'Yes' : 'No',
      guest.is_locked ? 'Yes' : 'No',
      new Date(guest.created_at).toLocaleDateString(),
    ])

    // Combine headers and rows
    const csv = [headers, ...rows].map((row) => row.join(',')).join('\n')

    // Download
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const link = document.createElement('a')
    const url = URL.createObjectURL(blob)

    link.setAttribute('href', url)
    link.setAttribute('download', `summer-ball-guests-${new Date().toISOString().split('T')[0]}.csv`)
    link.style.visibility = 'hidden'

    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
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
            <h1 className="text-4xl font-bold text-foreground mb-2">Export Guest Data</h1>
            <p className="text-muted-foreground">Download all guest information for catering and place cards</p>
          </div>
        </div>

        {error && (
          <div className="mb-6 p-4 bg-destructive/10 border border-destructive rounded-lg">
            <p className="text-destructive">{error}</p>
          </div>
        )}

        {/* Export Options */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Full Export */}
          <div className="bg-card rounded-lg p-6 shadow-md border border-border">
            <h2 className="text-xl font-bold text-foreground mb-4">Full Guest List</h2>
            <p className="text-sm text-muted-foreground mb-6">
              Export all guest information including dietary preferences, alcohol options, and seating status.
            </p>
            <button
              onClick={downloadCSV}
              disabled={guests.length === 0}
              className="flex items-center gap-2 px-6 py-3 rounded-lg bg-primary text-primary-foreground font-medium hover:bg-primary/80 disabled:opacity-50 disabled:cursor-not-allowed w-full justify-center"
            >
              <Download className="w-5 h-5" />
              Download CSV ({guests.length} guests)
            </button>
          </div>

          {/* Statistics */}
          <div className="bg-card rounded-lg p-6 shadow-md border border-border">
            <h2 className="text-xl font-bold text-foreground mb-4">Export Statistics</h2>
            <div className="space-y-3">
              <div className="flex justify-between items-center py-2 border-b border-border">
                <span className="text-foreground">Total Guests</span>
                <span className="font-bold text-foreground">{guests.length}</span>
              </div>
              <div className="flex justify-between items-center py-2 border-b border-border">
                <span className="text-foreground">With Seats</span>
                <span className="font-bold text-green-500">{guests.filter((g) => g.seat_id).length}</span>
              </div>
              <div className="flex justify-between items-center py-2 border-b border-border">
                <span className="text-foreground">Without Seats</span>
                <span className="font-bold text-amber-500">{guests.filter((g) => !g.seat_id).length}</span>
              </div>
              <div className="flex justify-between items-center py-2">
                <span className="text-foreground">Locked</span>
                <span className="font-bold text-blue-500">{guests.filter((g) => g.is_locked).length}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Preview Table */}
        <div className="mt-8 bg-card rounded-lg shadow-md border border-border overflow-hidden">
          <div className="p-6 border-b border-border">
            <h2 className="text-xl font-bold text-foreground">Data Preview</h2>
            <p className="text-sm text-muted-foreground mt-1">First 10 guests that will be exported</p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border bg-muted/50">
                  <th className="text-left py-3 px-4 font-semibold text-foreground">Name</th>
                  <th className="text-left py-3 px-4 font-semibold text-foreground">Card Name</th>
                  <th className="text-left py-3 px-4 font-semibold text-foreground">Dietary</th>
                  <th className="text-left py-3 px-4 font-semibold text-foreground">Alcohol</th>
                  <th className="text-left py-3 px-4 font-semibold text-foreground">Seat</th>
                </tr>
              </thead>
              <tbody>
                {guests.slice(0, 10).map((guest) => (
                  <tr key={guest.id} className="border-b border-border hover:bg-muted/30 transition">
                    <td className="py-3 px-4 text-foreground">{guest.name}</td>
                    <td className="py-3 px-4 text-foreground">{guest.place_card_name}</td>
                    <td className="py-3 px-4 text-foreground text-sm">{guest.dietary_requirement}</td>
                    <td className="py-3 px-4 text-foreground text-sm">{guest.alcohol_preference}</td>
                    <td className="py-3 px-4">
                      {guest.seat_id ? (
                        <span className="text-green-600 font-medium">✓ Assigned</span>
                      ) : (
                        <span className="text-amber-600 font-medium">- Unassigned</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {guests.length > 10 && (
            <div className="p-4 bg-muted/50 text-center text-sm text-muted-foreground">
              Showing 10 of {guests.length} guests
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
