'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { supabase } from '@/lib/supabase'
import AdminNav from '@/components/AdminNav'
import Link from 'next/link'
import { ArrowLeft, Trash2, Merge } from 'lucide-react'
import type { Guests } from '@/lib/types'

interface SeatDisplay {
  id: string
  seat_number: number
  guest_id: string | null
  guest?: Guests | null
}

interface TableDisplay {
  id: string
  table_number: number
  max_seats: number
  seats: SeatDisplay[]
  occupied: number
}

interface MergeState {
  sourceTable: string | null
  targetTable: string | null
}

export default function TableManagementPage() {
  const router = useRouter()
  const [loading, setLoading] = useState(true)
  const [isAdmin, setIsAdmin] = useState(false)
  const [tables, setTables] = useState<TableDisplay[]>([])
  const [error, setError] = useState<string | null>(null)
  const [selectedGuest, setSelectedGuest] = useState<{
    guestId: string
    fromTableId: string
    fromSeatId: string
  } | null>(null)
  const [moveMode, setMoveMode] = useState(false)
  const [mergeMode, setMergeMode] = useState(false)
  const [mergeState, setMergeState] = useState<MergeState>({
    sourceTable: null,
    targetTable: null,
  })
  const [success, setSuccess] = useState<string | null>(null)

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
      await fetchTableData()
    }

    checkAdminStatus()
  }, [router])

  const fetchTableData = async () => {
    try {
      setLoading(true)
      setError(null)

      // Fetch all tables
      const { data: tablesData, error: tableError } = await supabase
        .from('tables')
        .select('*')
        .order('table_number', { ascending: true })

      if (tableError) throw tableError

      // Fetch all seats with guest info
      const { data: seatsData, error: seatsError } = await supabase
        .from('seats')
        .select('id, table_id, seat_number, guest_id')
        .order('seat_number', { ascending: true })

      if (seatsError) throw seatsError

      // Fetch all guests
      const { data: guestsData, error: guestError } = await supabase
        .from('guests')
        .select('*')

      if (guestError) throw guestError

      // Create a map of guests by ID
      const guestMap = new Map(
        (guestsData || []).map(g => [g.id, g])
      )

      // Build table display structure
      const tablesWithSeats: TableDisplay[] = (tablesData || []).map(table => {
        const tableSeats = (seatsData || [])
          .filter(s => s.table_id === table.id)
          .map(s => ({
            id: s.id,
            seat_number: s.seat_number,
            guest_id: s.guest_id,
            guest: s.guest_id ? guestMap.get(s.guest_id) : null,
          }))

        return {
          id: table.id,
          table_number: table.table_number,
          max_seats: table.max_seats,
          seats: tableSeats,
          occupied: tableSeats.filter(s => s.guest_id !== null).length,
        }
      })

      setTables(tablesWithSeats)
    } catch (err) {
      console.error('Error fetching table data:', err)
      setError('Failed to load table data')
    } finally {
      setLoading(false)
    }
  }

  const handleMoveGuest = async (targetTableId: string, targetSeatId: string) => {
    if (!selectedGuest) return

    try {
      setError(null)

      // Check if target seat is available
      const targetTable = tables.find(t => t.id === targetTableId)
      const targetSeat = targetTable?.seats.find(s => s.id === targetSeatId)

      if (!targetSeat) {
        setError('Target seat not found')
        return
      }

      if (targetSeat.guest_id !== null) {
        setError('Target seat is already occupied')
        return
      }

      // Move the guest via API
      const response = await fetch('/api/admin/move-guest', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${(await supabase.auth.getSession()).data.session?.access_token || ''}`,
        },
        body: JSON.stringify({
          guestId: selectedGuest.guestId,
          fromSeatId: selectedGuest.fromSeatId,
          toSeatId: targetSeatId,
        }),
      })

      if (!response.ok) {
        const data = await response.json()
        throw new Error(data.error || 'Failed to move guest')
      }

      setSuccess('Guest moved successfully')
      setSelectedGuest(null)
      setMoveMode(false)
      setTimeout(() => setSuccess(null), 3000)
      await fetchTableData()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to move guest')
    }
  }

  const handleMergeTable = async () => {
    if (!mergeState.sourceTable || !mergeState.targetTable) {
      setError('Please select both source and target tables')
      return
    }

    if (mergeState.sourceTable === mergeState.targetTable) {
      setError('Source and target tables must be different')
      return
    }

    try {
      setError(null)

      const response = await fetch('/api/admin/merge-tables', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${(await supabase.auth.getSession()).data.session?.access_token || ''}`,
        },
        body: JSON.stringify({
          sourceTableId: mergeState.sourceTable,
          targetTableId: mergeState.targetTable,
        }),
      })

      if (!response.ok) {
        const data = await response.json()
        throw new Error(data.error || 'Failed to merge tables')
      }

      setSuccess('Tables merged successfully')
      setMergeState({ sourceTable: null, targetTable: null })
      setMergeMode(false)
      setTimeout(() => setSuccess(null), 3000)
      await fetchTableData()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to merge tables')
    }
  }

  const handleDeleteGuest = async (guestId: string) => {
    if (!window.confirm('Are you sure you want to unassign this guest from their seat? Their account will remain active.')) {
      return
    }

    try {
      setError(null)

      const response = await fetch('/api/admin/unassign-guest', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${(await supabase.auth.getSession()).data.session?.access_token || ''}`,
        },
        body: JSON.stringify({
          guestId,
        }),
      })

      if (!response.ok) {
        const data = await response.json()
        throw new Error(data.error || 'Failed to unassign guest')
      }

      setSuccess('Guest unassigned successfully')
      setTimeout(() => setSuccess(null), 3000)
      await fetchTableData()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to unassign guest')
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
        <div className="max-w-7xl mx-auto">
          {/* Header */}
          <div className="mb-8">
            <Link
              href="/dashboard"
              className="flex items-center gap-2 text-primary hover:text-primary/80 mb-4"
            >
              <ArrowLeft className="w-4 h-4" />
              Back to Dashboard
            </Link>
            <h1 className="text-4xl font-bold text-foreground mb-2">Table Management</h1>
            <p className="text-muted-foreground">
              View all tables and seats, move guests, or merge tables
            </p>
          </div>

          {/* Control Buttons */}
          <div className="mb-6 flex gap-3 flex-wrap">
            <button
              onClick={() => {
                setMoveMode(!moveMode)
                setMergeMode(false)
                setSelectedGuest(null)
              }}
              className={`px-4 py-2 rounded-lg font-medium transition-colors ${
                moveMode
                  ? 'bg-primary text-primary-foreground'
                  : 'bg-secondary hover:bg-secondary/80 text-secondary-foreground'
              }`}
            >
              {moveMode ? '✓ Move Mode Active' : 'Move Guest'}
            </button>
            <button
              onClick={() => {
                setMergeMode(!mergeMode)
                setMoveMode(false)
                setSelectedGuest(null)
              }}
              className={`px-4 py-2 rounded-lg font-medium transition-colors flex items-center gap-2 ${
                mergeMode
                  ? 'bg-primary text-primary-foreground'
                  : 'bg-secondary hover:bg-secondary/80 text-secondary-foreground'
              }`}
            >
              <Merge className="w-4 h-4" />
              {mergeMode ? '✓ Merge Mode Active' : 'Merge Tables'}
            </button>
            <button
              onClick={() => fetchTableData()}
              className="px-4 py-2 rounded-lg bg-muted hover:bg-muted/80 text-muted-foreground font-medium transition-colors"
            >
              Refresh
            </button>
          </div>

          {/* Status Messages */}
          {error && (
            <div className="mb-6 rounded-lg bg-destructive/10 border border-destructive p-4">
              <p className="text-destructive">{error}</p>
            </div>
          )}

          {success && (
            <div className="mb-6 rounded-lg bg-green-50 border border-green-200 p-4">
              <p className="text-green-700">✓ {success}</p>
            </div>
          )}

          {/* Move Mode Instructions */}
          {moveMode && (
            <div className="mb-6 rounded-lg bg-blue-50 border border-blue-200 p-4">
              <p className="text-blue-700">
                <strong>Move Mode:</strong> Click on a guest name to select them, then click on an empty seat to move them there.
                {selectedGuest && ' Click Cancel to deselect.'}
              </p>
              {selectedGuest && (
                <button
                  onClick={() => setSelectedGuest(null)}
                  className="mt-2 px-3 py-1 bg-blue-500 hover:bg-blue-600 text-white rounded text-sm"
                >
                  Cancel Selection
                </button>
              )}
            </div>
          )}

          {/* Merge Mode Instructions & Selection */}
          {mergeMode && (
            <div className="mb-6 rounded-lg bg-purple-50 border border-purple-200 p-4">
              <p className="text-purple-700 mb-3">
                <strong>Merge Mode:</strong> Select a source table and target table to move all guests from source to target.
              </p>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Source Table (to merge from)</label>
                  <select
                    value={mergeState.sourceTable || ''}
                    onChange={(e) =>
                      setMergeState(s => ({ ...s, sourceTable: e.target.value }))
                    }
                    className="w-full px-3 py-2 border border-gray-300 rounded-md text-gray-900"
                  >
                    <option value="">Select source table...</option>
                    {tables.map(table => (
                      <option key={table.id} value={table.id}>
                        Table {table.table_number} ({table.occupied}/{table.max_seats} occupied)
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Target Table (to merge into)</label>
                  <select
                    value={mergeState.targetTable || ''}
                    onChange={(e) =>
                      setMergeState(s => ({ ...s, targetTable: e.target.value }))
                    }
                    className="w-full px-3 py-2 border border-gray-300 rounded-md text-gray-900"
                  >
                    <option value="">Select target table...</option>
                    {tables.map(table => (
                      <option key={table.id} value={table.id}>
                        Table {table.table_number} ({table.occupied}/{table.max_seats} occupied)
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              {mergeState.sourceTable && mergeState.targetTable && (
                <div className="mt-4 flex gap-2">
                  <button
                    onClick={handleMergeTable}
                    className="px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white rounded-lg font-medium"
                  >
                    Confirm Merge
                  </button>
                  <button
                    onClick={() => setMergeState({ sourceTable: null, targetTable: null })}
                    className="px-4 py-2 bg-gray-300 hover:bg-gray-400 text-gray-900 rounded-lg font-medium"
                  >
                    Clear Selection
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Tables Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-2 2xl:grid-cols-3 gap-6">
            {tables.map(table => (
              <div
                key={table.id}
                className={`rounded-lg border-2 p-6 transition-colors ${
                  mergeMode && mergeState.sourceTable === table.id
                    ? 'bg-orange-50 border-orange-300'
                    : mergeMode && mergeState.targetTable === table.id
                    ? 'bg-green-50 border-green-300'
                    : 'bg-card border-border'
                }`}
              >
                {/* Table Header */}
                <div className="mb-4 pb-4 border-b border-border flex items-center justify-between">
                  <div>
                    <h2 className="text-2xl font-bold text-foreground">
                      Table {table.table_number}
                    </h2>
                    <p className="text-sm text-muted-foreground">
                      {table.occupied} / {table.max_seats} seats occupied
                    </p>
                  </div>
                  <div className="text-3xl font-bold text-primary">{table.occupied}</div>
                </div>

                {/* Seats Grid */}
                <div className="space-y-2">
                  {table.seats.map(seat => (
                    <div
                      key={seat.id}
                      className={`p-3 rounded-lg border transition-all ${
                        seat.guest_id
                          ? 'bg-primary/10 border-primary'
                          : 'bg-muted/50 border-border'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex-1">
                          <p className="text-sm font-semibold text-muted-foreground">
                            Seat {seat.seat_number}
                          </p>
                          {seat.guest ? (
                            <div>
                              <p className="font-medium text-foreground">
                                {seat.guest.place_card_name || 'Unknown'}
                              </p>
                              <p className="text-xs text-muted-foreground">
                                {seat.guest.dietary_requirement && `Dietary: ${seat.guest.dietary_requirement}`}
                                {seat.guest.dietary_other && ` (${seat.guest.dietary_other})`}
                              </p>
                            </div>
                          ) : (
                            <p className="text-muted-foreground italic">Empty</p>
                          )}
                        </div>

                        {/* Action Buttons */}
                        <div className="flex gap-1 flex-shrink-0">
                          {seat.guest && (
                            <>
                              {moveMode && (
                                <button
                                  onClick={() => {
                                    if (selectedGuest?.guestId === seat.guest?.id) {
                                      setSelectedGuest(null)
                                    } else {
                                      setSelectedGuest({
                                        guestId: seat.guest!.id,
                                        fromTableId: table.id,
                                        fromSeatId: seat.id,
                                      })
                                    }
                                  }}
                                  className={`px-2 py-1 rounded text-xs font-medium transition-colors ${
                                    selectedGuest?.guestId === seat.guest?.id
                                      ? 'bg-accent text-accent-foreground'
                                      : 'bg-secondary hover:bg-secondary/80 text-secondary-foreground'
                                  }`}
                                >
                                  {selectedGuest?.guestId === seat.guest?.id ? '✓ Selected' : 'Select'}
                                </button>
                              )}
                              <button
                                onClick={() => handleDeleteGuest(seat.guest!.id)}
                                className="px-2 py-1 rounded text-xs font-medium bg-destructive/10 hover:bg-destructive/20 text-destructive transition-colors"
                                title="Unassign guest"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            </>
                          )}
                          {moveMode && !seat.guest && selectedGuest && (
                            <button
                              onClick={() =>
                                handleMoveGuest(table.id, seat.id)
                              }
                              className="px-2 py-1 rounded text-xs font-medium bg-green-500 hover:bg-green-600 text-white transition-colors w-full"
                            >
                              Move here
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
