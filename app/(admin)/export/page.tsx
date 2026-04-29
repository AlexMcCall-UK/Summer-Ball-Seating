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
  const [unregisteredStats, setUnregisteredStats] = useState<{
    total: number
    neverSignedUp: number
    signedUpNoGuest: number
  } | null>(null)
  const [loadingUnregisteredStats, setLoadingUnregisteredStats] = useState(false)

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
      await fetchUnregisteredStats()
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

  const fetchUnregisteredStats = async () => {
    try {
      setLoadingUnregisteredStats(true)
      const { data: sessionData } = await supabase.auth.getSession()
      const token = sessionData?.session?.access_token

      if (!token) {
        throw new Error('Authentication failed')
      }

      const res = await fetch('/api/admin/unregistered-invitations', {
        headers: {
          'Authorization': `Bearer ${token}`,
        },
      })

      if (!res.ok) {
        throw new Error('Failed to fetch stats')
      }

      const data = await res.json()

      setUnregisteredStats({
        total: data.count,
        neverSignedUp: data.neverSignedUp,
        signedUpNoGuest: data.signedUpNoGuest,
      })
    } catch (err) {
      console.error('Error fetching unregistered stats:', err)
    } finally {
      setLoadingUnregisteredStats(false)
    }
  }

  const downloadCSV = () => {
    if (guests.length === 0) {
      alert('No guests to export')
      return
    }

    // Helper function to clean dietary requirement
    const cleanDietaryRequirement = (dietary: string) => {
      if (!dietary) return 'None'
      const items = dietary.split(', ').filter((d: string) => d && d !== 'None')
      return items.length > 0 ? items.join(', ') : 'None'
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
      `"${cleanDietaryRequirement(guest.dietary_requirement)}"`,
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

  const downloadFullGuestList = async () => {
    if (guests.length === 0) {
      alert('No guests to export')
      return
    }

    try {
      // Try to fetch guests with emails from API
      let emailMap = new Map<string, string>()
      let userNameMap = new Map<string, string>()
      
      try {
        const res = await fetch('/api/guests/with-emails')
        if (res.ok) {
          const data = await res.json()
          if (data.guests) {
            emailMap = new Map(data.guests.map((g: any) => [g.id, g.email || '']))
            userNameMap = new Map(data.guests.map((g: any) => [g.id, g.user_name || '']))
            console.log('Successfully fetched emails and user names from API')
          }
        } else {
          console.warn('Email API returned error:', res.status)
        }
      } catch (apiErr) {
        console.warn('Could not fetch emails from API:', apiErr)
        // Continue without emails - they will be empty strings
      }

      // Fetch tables and seats for seating info
      const { data: tables, error: tablesError } = await supabase
        .from('tables')
        .select('id, table_number')

      const { data: seats, error: seatsError } = await supabase
        .from('seats')
        .select('id, table_id, seat_number, guest_id')

      if (tablesError || seatsError) {
        throw new Error('Failed to fetch seating information')
      }

      // Create lookup maps
      const tableMap = new Map(tables?.map((t: any) => [t.id, t.table_number]) || [])
      const seatMap = new Map(seats?.map((s: any) => [s.guest_id, { tableNumber: tableMap.get(s.table_id), seatNumber: s.seat_number }]) || [])

      // CSV headers
      const headers = ['Table', 'Seat', 'Name', 'Alcohol', 'Dietary', 'Dietary Other', 'User Name', 'Email']

      // CSV rows - sorted by table and seat
      const rows = guests
        .map((guest) => {
          const seatInfo = seatMap.get(guest.id)
          const email = emailMap.get(guest.id) || ''
          const userName = userNameMap.get(guest.id) || ''
          return {
            tableNumber: seatInfo?.tableNumber || 999, // Unassigned at end
            seatNumber: seatInfo?.seatNumber || 0,
            row: [
              seatInfo?.tableNumber || 'Unassigned',
              seatInfo?.seatNumber || '',
              `"${guest.name}"`,
              `"${guest.alcohol_preference || ''}"`,
              `"${guest.dietary_requirement || ''}"`,
              `"${guest.dietary_other || ''}"`,
              `"${userName}"`,
              `"${email}"`,
            ],
          }
        })
        .sort((a, b) => {
          // Sort first by table number (ascending)
          if (a.tableNumber !== b.tableNumber) {
            return a.tableNumber - b.tableNumber
          }
          // Then by seat number (ascending)
          return a.seatNumber - b.seatNumber
        })
        .map((item) => item.row)

      // Combine headers and rows
      const csv = [headers, ...rows].map((row) => row.join(',')).join('\n')

      // Download
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
      const link = document.createElement('a')
      const url = URL.createObjectURL(blob)

      link.setAttribute('href', url)
      link.setAttribute('download', `summer-ball-full-guest-list-${new Date().toISOString().split('T')[0]}.csv`)
      link.style.visibility = 'hidden'

      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
      
      if (emailMap.size === 0) {
        alert('Export complete! Note: User Name and Email columns are empty. This requires SUPABASE_SERVICE_ROLE_KEY to be set.')
      }
    } catch (err) {
      console.error('Error downloading full guest list:', err)
      alert('Failed to download full guest list: ' + (err instanceof Error ? err.message : 'Unknown error'))
    }
  }

  const downloadUnregisteredInvitations = async () => {
    try {
      // Get the current session to retrieve the auth token
      const { data: sessionData } = await supabase.auth.getSession()
      const token = sessionData?.session?.access_token

      if (!token) {
        alert('Authentication failed. Please log in again.')
        return
      }

      const res = await fetch('/api/admin/unregistered-invitations', {
        headers: {
          'Authorization': `Bearer ${token}`,
        },
      })

      if (!res.ok) {
        const error = await res.json()
        throw new Error(error.error || 'Failed to fetch unregistered invitations')
      }

      const data = await res.json()
      const invitations = data.invitations || []

      if (invitations.length === 0) {
        alert('No unregistered invitations to export')
        return
      }

      // CSV headers
      const headers = ['Email', 'Student Name', 'Student ID', 'Quantity', 'Purchase Date', 'Invited Date', 'Category']

      // CSV rows
      const rows = invitations.map((inv: any) => [
        `"${inv.email}"`,
        `"${(inv.student_name || '').replace(/"/g, '')}"`,
        `"${inv.student_id || ''}"`,
        inv.quantity || '',
        inv.purchase_date || '',
        new Date(inv.created_at).toLocaleDateString(),
        `"${inv.category || 'Unknown'}"`,
      ])

      // Combine headers and rows
      const csv = [headers, ...rows].map((row) => row.join(',')).join('\n')

      // Download
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
      const link = document.createElement('a')
      const url = URL.createObjectURL(blob)

      link.setAttribute('href', url)
      link.setAttribute('download', `unregistered-invitations-${new Date().toISOString().split('T')[0]}.csv`)
      link.style.visibility = 'hidden'

      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)

      alert(`Export complete! ${invitations.length} unregistered invitations exported.`)
    } catch (err) {
      console.error('Error downloading unregistered invitations:', err)
      alert('Failed to download unregistered invitations: ' + (err instanceof Error ? err.message : 'Unknown error'))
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
          {/* Catering Export */}
          <div className="bg-card rounded-lg p-6 shadow-md border border-border">
            <h2 className="text-xl font-bold text-foreground mb-4">For Catering & Place Cards</h2>
            <p className="text-sm text-muted-foreground mb-6">
              All guest details including dietary, alcohol preferences, and place card names.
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

          {/* Full Guest List by Table */}
          <div className="bg-card rounded-lg p-6 shadow-md border border-border">
            <h2 className="text-xl font-bold text-foreground mb-4">Full Guest List</h2>
            <p className="text-sm text-muted-foreground mb-6">
              Organized by table & seat: Table, Seat, Name, Alcohol, Dietary, Email
            </p>
            <button
              onClick={downloadFullGuestList}
              disabled={guests.length === 0}
              className="flex items-center gap-2 px-6 py-3 rounded-lg bg-blue-600 text-white font-medium hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed w-full justify-center"
            >
              <Download className="w-5 h-5" />
              Download CSV ({guests.length} guests)
            </button>
          </div>

          {/* Unregistered Invitations Export */}
          <div className="bg-card rounded-lg p-6 shadow-md border border-border">
            <h2 className="text-xl font-bold text-foreground mb-4">Unregistered Invitations</h2>
            <p className="text-sm text-muted-foreground mb-6">
              People who were invited but haven't logged in yet. Use to send reminder emails.
            </p>

            {/* Stats Box */}
            {unregisteredStats && (
              <div className="mb-6">
                <div className="bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-900 rounded-lg p-4 mb-3">
                  <div className="grid grid-cols-3 gap-4">
                    <div className="text-center">
                      <div className="text-2xl font-bold text-amber-600 dark:text-amber-400">
                        {unregisteredStats.total}
                      </div>
                      <div className="text-xs text-amber-700 dark:text-amber-300 font-medium">Total</div>
                    </div>
                    <div className="text-center border-l border-r border-amber-200 dark:border-amber-900">
                      <div className="text-2xl font-bold text-red-600 dark:text-red-400">
                        {unregisteredStats.neverSignedUp}
                      </div>
                      <div className="text-xs text-red-700 dark:text-red-300 font-medium">Never Signed Up</div>
                    </div>
                    <div className="text-center">
                      <div className="text-2xl font-bold text-yellow-600 dark:text-yellow-400">
                        {unregisteredStats.signedUpNoGuest}
                      </div>
                      <div className="text-xs text-yellow-700 dark:text-yellow-300 font-medium">Signed Up, No Details</div>
                    </div>
                  </div>
                </div>
                <div className="text-xs text-muted-foreground bg-muted/50 rounded p-3 space-y-1">
                  <p><span className="font-semibold text-red-600 dark:text-red-400">Never Signed Up:</span> Invited but never accessed the seating system</p>
                  <p><span className="font-semibold text-yellow-600 dark:text-yellow-400">Signed Up, No Details:</span> Created account but haven't filled in their guest information yet</p>
                </div>
              </div>
            )}

            {loadingUnregisteredStats && (
              <div className="mb-6 p-4 bg-muted rounded-lg text-center">
                <p className="text-sm text-muted-foreground">Loading stats...</p>
              </div>
            )}

            <button
              onClick={downloadUnregisteredInvitations}
              className="flex items-center gap-2 px-6 py-3 rounded-lg bg-amber-600 text-white font-medium hover:bg-amber-700 disabled:opacity-50 disabled:cursor-not-allowed w-full justify-center"
            >
              <Download className="w-5 h-5" />
              Download CSV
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
