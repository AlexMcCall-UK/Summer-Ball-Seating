'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { supabase } from '@/lib/supabase'
import Link from 'next/link'
import AdminNav from '@/components/AdminNav'
import { PieChart, Pie, Cell, ResponsiveContainer, Legend, Tooltip } from 'recharts'
import { Users, Check, Mail, Clock } from 'lucide-react'
import { Invitations } from '@/lib/types'

interface DashboardStats {
  totalInvited: number
  usersRegistered: number
  seatsSelected: number
  tableOccupancy: Array<{
    tableNumber: number
    occupied: number
    total: number
  }>
}

interface TableData {
  id: string
  table_number: number
  is_reserved: boolean
}

export default function AdminDashboard() {
  const router = useRouter()
  const [loading, setLoading] = useState(true)
  const [isAdmin, setIsAdmin] = useState(false)
  const [stats, setStats] = useState<DashboardStats | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [reservedTables, setReservedTables] = useState<TableData[]>([])
  const [loadingReservations, setLoadingReservations] = useState(false)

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
      await fetchDashboardData()
    }

    checkAdminStatus()
  }, []) // remove router from dependency array to prevent re-renders

  const fetchDashboardData = async () => {
    try {
      setLoading(true)
      
      // Fetch invitations
      const { data: invitations, error: invError } = await supabase
        .from('invitations')
        .select('*')
      
      if (invError) throw invError

      // Fetch guests with seat info
      const { data: guests, error: guestError } = await supabase
        .from('guests')
        .select('id, seat_id')
      
      if (guestError) throw guestError

      // Fetch tables and seats for occupancy
      const { data: tables, error: tableError } = await supabase
        .from('tables')
        .select('id, table_number, max_seats')
      
      if (tableError) throw tableError

      const { data: seats, error: seatError } = await supabase
        .from('seats')
        .select('table_id, guest_id')
      
      if (seatError) throw seatError

      // Calculate statistics
      const invitationList = (invitations || []) as Invitations[]
      const guestList = guests || []
      const tableList = tables || []
      const seatList = seats || []

      const totalInvited = invitationList.length
      const usersRegistered = guestList.length
      const seatsSelected = guestList.filter(g => g.seat_id !== null).length

      // Calculate table occupancy
      const tableOccupancy = tableList.map(table => {
        const occupiedSeats = seatList.filter(
          s => s.table_id === table.id && s.guest_id !== null
        ).length
        return {
          tableNumber: table.table_number,
          occupied: occupiedSeats,
          total: table.max_seats,
        }
      })

      setStats({
        totalInvited,
        usersRegistered,
        seatsSelected,
        tableOccupancy,
      })
    } catch (err) {
      console.error('Error fetching dashboard data:', err)
      setError('Failed to load dashboard data')
    } finally {
      setLoading(false)
    }
  }

  const getPieData = () => {
    if (!stats) return []
    return [
      {
        name: 'Seats Selected',
        value: stats.seatsSelected,
        color: '#10b981',
      },
      {
        name: 'Users Not Yet Seated',
        value: Math.max(0, stats.usersRegistered - stats.seatsSelected),
        color: '#3b82f6',
      },
      {
        name: 'Invitations Not Yet Registered',
        value: Math.max(0, stats.totalInvited - stats.usersRegistered),
        color: '#f59e0b',
      },
    ].filter(item => item.value > 0)
  }

  const fetchReservedTables = async () => {
    try {
      setLoadingReservations(true)
      const { data, error } = await supabase
        .from('tables')
        .select('id, table_number, is_reserved')
        .order('table_number', { ascending: true })
      
      if (error) throw error
      setReservedTables(data || [])
    } catch (err) {
      console.error('Error fetching reserved tables:', err)
      setError('Failed to load table reservations')
    } finally {
      setLoadingReservations(false)
    }
  }

  const toggleTableReservation = async (tableId: string, currentState: boolean) => {
    try {
      const { data: session } = await supabase.auth.getSession()
      const response = await fetch('/api/admin/reserve-tables', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session?.session?.access_token}`,
        },
        body: JSON.stringify({ 
          table_id: tableId, 
          is_reserved: !currentState 
        }),
      })
      
      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.error || 'Failed to update table reservation')
      }
      
      // Update local state
      setReservedTables(tables =>
        tables.map(t =>
          t.id === tableId ? { ...t, is_reserved: !currentState } : t
        )
      )
    } catch (err) {
      alert('Failed to update table reservation: ' + (err instanceof Error ? err.message : 'Unknown error'))
    }
  }

  // Fetch reserved tables on mount
  useEffect(() => {
    if (isAdmin) {
      fetchReservedTables()
    }
  }, [isAdmin])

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
        <div className="max-w-7xl mx-auto">
          {/* Header */}
          <div className="mb-12">
          <div className="flex justify-between items-center mb-6">
            <div>
              <h1 className="text-4xl font-bold text-foreground mb-2">
                Admin Dashboard
              </h1>
              <p className="text-muted-foreground">May 8, 2026 @ 6pm • 350 Guests, 35 Tables</p>
            </div>
          </div>
        </div>

        {error && (
          <div className="mb-6 p-4 bg-destructive/10 border border-destructive rounded-lg">
            <p className="text-destructive">{error}</p>
          </div>
        )}

        {/* Key Statistics */}
        {stats && (
          <>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-12">
              {/* Total Invited */}
              <div className="bg-card rounded-lg p-6 shadow-md border border-border">
                <div className="flex items-center justify-between mb-2">
                  <h3 className="text-sm font-medium text-muted-foreground">Total Invited</h3>
                  <Users className="w-5 h-5 text-muted-foreground" />
                </div>
                <p className="text-3xl font-bold text-foreground">{stats.totalInvited}</p>
                <p className="text-xs text-muted-foreground mt-2">of 350 guests</p>
              </div>

              {/* Users Registered */}
              <div className="bg-card rounded-lg p-6 shadow-md border border-border">
                <div className="flex items-center justify-between mb-2">
                  <h3 className="text-sm font-medium text-muted-foreground">Users Registered</h3>
                  <Mail className="w-5 h-5 text-blue-500" />
                </div>
                <p className="text-3xl font-bold text-foreground">{stats.usersRegistered}</p>
                <p className="text-xs text-muted-foreground mt-2">
                  {stats.totalInvited > 0 ? `${Math.round((stats.usersRegistered / stats.totalInvited) * 100)}% of invited` : 'No registrations yet'}
                </p>
              </div>

              {/* Seats Selected */}
              <div className="bg-card rounded-lg p-6 shadow-md border border-border">
                <div className="flex items-center justify-between mb-2">
                  <h3 className="text-sm font-medium text-muted-foreground">Seats Selected</h3>
                  <Check className="w-5 h-5 text-green-500" />
                </div>
                <p className="text-3xl font-bold text-foreground">{stats.seatsSelected}</p>
                <p className="text-xs text-muted-foreground mt-2">
                  {stats.usersRegistered > 0 ? `${Math.round((stats.seatsSelected / stats.usersRegistered) * 100)}%  of registered` : 'No seats selected yet'}
                </p>
              </div>

              {/* Total Invitations */}
              <div className="bg-card rounded-lg p-6 shadow-md border border-border">
                <div className="flex items-center justify-between mb-2">
                  <h3 className="text-sm font-medium text-muted-foreground">Total Invitations</h3>
                  <Clock className="w-5 h-5 text-amber-500" />
                </div>
                <p className="text-3xl font-bold text-foreground">{stats.totalInvited}</p>
                <p className="text-xs text-muted-foreground mt-2">
                  {stats.totalInvited > 0 ? `${stats.totalInvited - stats.usersRegistered} awaiting registration` : 'No invitations yet'}
                </p>
              </div>
            </div>

            {/* Charts Section */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 mb-12">
              {/* Pie Chart */}
              <div className="bg-card rounded-lg p-6 shadow-md border border-border">
                <h2 className="text-xl font-bold text-foreground mb-6">Guest Status Overview</h2>
                <div className="flex items-center justify-center" style={{ height: '350px' }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={getPieData()}
                        cx="50%"
                        cy="50%"
                        innerRadius={60}
                        outerRadius={100}
                        paddingAngle={5}
                        dataKey="value"
                        label
                      >
                        {getPieData().map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip 
                        formatter={(value: number) => value}
                        contentStyle={{
                          backgroundColor: 'var(--background)',
                          border: '1px solid var(--border)',
                          borderRadius: '8px',
                          color: 'var(--foreground)',
                        }}
                      />
                      <Legend 
                        verticalAlign="bottom"
                        height={36}
                        wrapperStyle={{
                          paddingTop: '20px',
                        }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Status Legend */}
              <div className="bg-card rounded-lg p-6 shadow-md border border-border">
                <h2 className="text-xl font-bold text-foreground mb-6">Status Breakdown</h2>
                <div className="space-y-4">
                  <div className="flex items-center gap-4 p-4 bg-bg rounded-lg border border-border">
                    <div className="w-4 h-4 rounded-full bg-green-500"></div>
                    <div className="flex-1">
                      <p className="font-medium text-foreground">Seats Selected</p>
                      <p className="text-sm text-muted-foreground">Guests who have chosen their seat</p>
                    </div>
                    <p className="text-2xl font-bold text-green-500">{stats.seatsSelected}</p>
                  </div>
                  
                  <div className="flex items-center gap-4 p-4 bg-bg rounded-lg border border-border">
                    <div className="w-4 h-4 rounded-full bg-blue-500"></div>
                    <div className="flex-1">
                      <p className="font-medium text-foreground">Registered No Seat</p>
                      <p className="text-sm text-muted-foreground">Users registered but haven't selected seat</p>
                    </div>
                    <p className="text-2xl font-bold text-blue-500">
                      {Math.max(0, stats.usersRegistered - stats.seatsSelected)}
                    </p>
                  </div>
                  
                  <div className="flex items-center gap-4 p-4 bg-bg rounded-lg border border-border">
                    <div className="w-4 h-4 rounded-full bg-amber-500"></div>
                    <div className="flex-1">
                      <p className="font-medium text-foreground">Not Yet Registered</p>
                      <p className="text-sm text-muted-foreground">Invitations sent but user hasn't registered</p>
                    </div>
                    <p className="text-2xl font-bold text-amber-500">{Math.max(0, stats.totalInvited - stats.usersRegistered)}</p>
                  </div>
                </div>
              </div>
            </div>

            {/* Actions */}
            <div className="bg-card rounded-lg p-6 shadow-md border border-border mb-12">
              <h2 className="text-xl font-bold text-foreground mb-6">Actions</h2>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                <Link
                  href="/invitations"
                  className="block p-4 rounded-lg bg-primary/10 hover:bg-primary/20 border border-primary/50 transition"
                >
                  <h3 className="font-semibold text-foreground mb-1">Manage Invitations</h3>
                  <p className="text-xs text-muted-foreground">Upload CSV and send emails</p>
                </Link>

                <Link
                  href="/guests"
                  className="block p-4 rounded-lg bg-primary/10 hover:bg-primary/20 border border-primary/50 transition"
                >
                  <h3 className="font-semibold text-foreground mb-1">View All Guests</h3>
                  <p className="text-xs text-muted-foreground">See guest info and preferences</p>
                </Link>

                <Link
                  href="/export"
                  className="block p-4 rounded-lg bg-primary/10 hover:bg-primary/20 border border-primary/50 transition"
                >
                  <h3 className="font-semibold text-foreground mb-1">Export Data</h3>
                  <p className="text-xs text-muted-foreground">Download CSV for catering</p>
                </Link>

                <Link
                  href="/table-management"
                  className="block p-4 rounded-lg bg-primary/10 hover:bg-primary/20 border border-primary/50 transition"
                >
                  <h3 className="font-semibold text-foreground mb-1">Manage Tables</h3>
                  <p className="text-xs text-muted-foreground">View all tables, move guests, merge tables</p>
                </Link>

                <button
                  onClick={async () => {
                    const confirmed = window.confirm(
                      'Are you sure? This will lock all guests from making changes.'
                    )
                    if (confirmed) {
                      try {
                        const { data: session } = await supabase.auth.getSession()
                        const response = await fetch('/api/admin/lock-guests', {
                          method: 'POST',
                          headers: {
                            'Content-Type': 'application/json',
                            Authorization: `Bearer ${session?.session?.access_token}`,
                          },
                          body: JSON.stringify({ action: 'lock' }),
                        })
                        
                        if (!response.ok) {
                          const error = await response.json()
                          throw new Error(error.error || 'Failed to lock guests')
                        }
                        
                        alert('All guests locked in successfully!')
                        await fetchDashboardData()
                      } catch (err) {
                        alert('Failed to lock guests: ' + (err instanceof Error ? err.message : 'Unknown error'))
                      }
                    }
                  }}
                  className="block p-4 rounded-lg bg-destructive/10 hover:bg-destructive/20 border border-destructive/50 transition text-left"
                >
                  <h3 className="font-semibold text-destructive mb-1">Lock In Selections</h3>
                  <p className="text-xs text-muted-foreground">Freeze all guest choices</p>
                </button>

                <button
                  onClick={async () => {
                    const confirmed = window.confirm(
                      'Are you sure? This will unlock all guests and allow them to make changes again.'
                    )
                    if (confirmed) {
                      try {
                        const { data: session } = await supabase.auth.getSession()
                        const response = await fetch('/api/admin/lock-guests', {
                          method: 'POST',
                          headers: {
                            'Content-Type': 'application/json',
                            Authorization: `Bearer ${session?.session?.access_token}`,
                          },
                          body: JSON.stringify({ action: 'unlock' }),
                        })
                        
                        if (!response.ok) {
                          const error = await response.json()
                          throw new Error(error.error || 'Failed to unlock guests')
                        }
                        
                        alert('All guests unlocked successfully!')
                        await fetchDashboardData()
                      } catch (err) {
                        alert('Failed to unlock guests: ' + (err instanceof Error ? err.message : 'Unknown error'))
                      }
                    }
                  }}
                  className="block p-4 rounded-lg bg-blue-500/10 hover:bg-blue-500/20 border border-blue-500/50 transition text-left"
                >
                  <h3 className="font-semibold text-blue-600 mb-1">Unlock Selections</h3>
                  <p className="text-xs text-muted-foreground">Allow guests to make changes again</p>
                </button>

                <button
                  onClick={async () => {
                    const confirmStep1 = window.confirm(
                      'This will DELETE all guest records (invitations remain). Are you absolutely sure?'
                    )
                    if (!confirmStep1) return

                    const confirmStep2 = window.confirm(
                      'This is irreversible. Type "DELETE ALL" in the next prompt to confirm.'
                    )
                    if (!confirmStep2) return

                    const userInput = window.prompt('Type "DELETE ALL" to confirm:')
                    if (userInput !== 'DELETE ALL') {
                      alert('Cancelled.')
                      return
                    }

                    try {
                      // Delete all guests via API
                      const { data: session } = await supabase.auth.getSession()
                      const response = await fetch('/api/admin/delete-data', {
                        method: 'POST',
                        headers: {
                          'Content-Type': 'application/json',
                          Authorization: `Bearer ${session?.session?.access_token}`,
                        },
                        body: JSON.stringify({ action: 'delete-guests' }),
                      })
                      
                      if (!response.ok) {
                        const error = await response.json()
                        throw new Error(error.error || 'Failed to delete guests')
                      }
                      
                      alert('All guests deleted successfully!')
                      await fetchDashboardData()
                    } catch (err) {
                      alert('Failed to delete guests: ' + (err instanceof Error ? err.message : 'Unknown error'))
                    }
                  }}
                  className="block p-4 rounded-lg bg-red-900/20 hover:bg-red-900/30 border border-red-600/50 transition text-left"
                >
                  <h3 className="font-semibold text-red-600 mb-1">Delete All Guests</h3>
                  <p className="text-xs text-muted-foreground">Remove all guest records permanently</p>
                </button>

                <button
                  onClick={async () => {
                    const confirmStep1 = window.confirm(
                      'This will DELETE all invitations. Are you absolutely sure?'
                    )
                    if (!confirmStep1) return

                    const confirmStep2 = window.confirm(
                      'This is irreversible. Type "DELETE ALL" in the next prompt to confirm.'
                    )
                    if (!confirmStep2) return

                    const userInput = window.prompt('Type "DELETE ALL" to confirm:')
                    if (userInput !== 'DELETE ALL') {
                      alert('Cancelled.')
                      return
                    }

                    try {
                      // Delete all invitations via API
                      const { data: session } = await supabase.auth.getSession()
                      const response = await fetch('/api/admin/delete-data', {
                        method: 'POST',
                        headers: {
                          'Content-Type': 'application/json',
                          Authorization: `Bearer ${session?.session?.access_token}`,
                        },
                        body: JSON.stringify({ action: 'delete-invitations' }),
                      })
                      
                      if (!response.ok) {
                        const error = await response.json()
                        throw new Error(error.error || 'Failed to delete invitations')
                      }
                      
                      alert('All invitations deleted successfully!')
                      await fetchDashboardData()
                    } catch (err) {
                      console.error('Error deleting invitations:', err)
                      alert('Failed to delete invitations: ' + (err instanceof Error ? err.message : 'Unknown error'))
                    }
                  }}
                  className="block p-4 rounded-lg bg-red-900/20 hover:bg-red-900/30 border border-red-600/50 transition text-left"
                >
                  <h3 className="font-semibold text-red-600 mb-1">Delete All Invitations</h3>
                  <p className="text-xs text-muted-foreground">Remove all invitation records permanently</p>
                </button>

                <button
                  onClick={async () => {
                    const confirmStep1 = window.confirm(
                      'This will DELETE all user accounts (except the current admin). Are you absolutely sure?'
                    )
                    if (!confirmStep1) return

                    const confirmStep2 = window.confirm(
                      'This is irreversible. Type "DELETE ALL" in the next prompt to confirm.'
                    )
                    if (!confirmStep2) return

                    const userInput = window.prompt('Type "DELETE ALL" to confirm:')
                    if (userInput !== 'DELETE ALL') {
                      alert('Cancelled.')
                      return
                    }

                    try {
                      // Delete all users via API
                      const { data: session } = await supabase.auth.getSession()
                      const response = await fetch('/api/admin/delete-data', {
                        method: 'POST',
                        headers: {
                          'Content-Type': 'application/json',
                          Authorization: `Bearer ${session?.session?.access_token}`,
                        },
                        body: JSON.stringify({ action: 'delete-users' }),
                      })
                      
                      if (!response.ok) {
                        const error = await response.json()
                        throw new Error(error.error || 'Failed to delete users')
                      }
                      
                      const result = await response.json()
                      alert(`All users deleted successfully! (Removed ${result.deletedCount} user(s))`)
                      await fetchDashboardData()
                    } catch (err) {
                      console.error('Error deleting users:', err)
                      alert('Failed to delete users: ' + (err instanceof Error ? err.message : 'Unknown error'))
                    }
                  }}
                  className="block p-4 rounded-lg bg-red-950/30 hover:bg-red-950/40 border border-red-700/50 transition text-left"
                >
                  <h3 className="font-semibold text-red-700 mb-1">Delete All Users</h3>
                  <p className="text-xs text-muted-foreground">Remove all user accounts permanently (keeps current admin)</p>
                </button>
              </div>
            </div>

            {/* Manage Table Reservations */}
            <div className="bg-card rounded-lg p-6 shadow-md border border-border mb-12">
              <h2 className="text-xl font-bold text-foreground mb-6">Manage Table Reservations</h2>
              <p className="text-sm text-muted-foreground mb-6">
                Reserve tables for staff. Reserved tables will appear grayed out to students.
              </p>
              {loadingReservations ? (
                <p className="text-muted-foreground">Loading tables...</p>
              ) : (
                <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-3">
                  {reservedTables.map((table) => (
                    <button
                      key={table.id}
                      onClick={() => toggleTableReservation(table.id, table.is_reserved)}
                      className={`p-4 rounded-lg border-2 transition-all text-center ${
                        table.is_reserved
                          ? 'border-amber-500/50 bg-amber-500/10 hover:bg-amber-500/20'
                          : 'border-border bg-bg hover:bg-muted'
                      }`}
                    >
                      <p className="font-bold text-foreground">Table {table.table_number}</p>
                      <p className={`text-xs mt-2 font-semibold ${
                        table.is_reserved ? 'text-amber-600' : 'text-muted-foreground'
                      }`}>
                        {table.is_reserved ? 'Reserved' : 'Available'}
                      </p>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Table Occupancy */}
            <div className="bg-card rounded-lg p-6 shadow-md border border-border">
              <h2 className="text-xl font-bold text-foreground mb-6">Table Occupancy</h2>
              <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-3">
                {stats.tableOccupancy.map((table) => (
                  <div
                    key={table.tableNumber}
                    className="p-3 rounded-lg bg-bg border border-border text-center"
                  >
                    <p className="font-bold text-foreground text-lg">
                      Table {table.tableNumber}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      {table.occupied}/{table.total}
                    </p>
                    <div className="mt-2 w-full bg-muted rounded-full h-1.5">
                      <div
                        className="bg-green-500 h-1.5 rounded-full"
                        style={{
                          width: `${(table.occupied / table.total) * 100}%`,
                        }}
                      ></div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </>
        )}
        </div>
      </div>
    </div>
  )
}
