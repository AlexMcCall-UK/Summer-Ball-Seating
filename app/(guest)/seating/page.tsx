'use client'

import { useEffect, useState, useRef } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { supabase } from '@/lib/supabase'
import type { Guests } from '@/lib/types'

interface TableWithOccupancy {
  id: string
  table_number: number
  max_seats: number
  occupied_seats: number
  available_seats: number
  is_reserved?: boolean
}

interface Seat {
  id: string
  seat_number: number
  guest_id: string | null
  guests?: {
    place_card_name: string
    dietary_requirement: string
    alcohol_preference: string
  } | null
}

export default function SeatingPage() {
  const router = useRouter()
  const [tables, setTables] = useState<TableWithOccupancy[]>([])
  const [selectedTable, setSelectedTable] = useState<string | null>(null)
  const [seats, setSeats] = useState<Seat[]>([])
  const [guestData, setGuestData] = useState<Guests | null>(null)
  const [loading, setLoading] = useState(true)
  const [authChecked, setAuthChecked] = useState(false)
  const [formVisible, setFormVisible] = useState(false)
  const [editingSeatedInfo, setEditingSeatedInfo] = useState(false)
  const [showTableModal, setShowTableModal] = useState(false)
  const [tableGuests, setTableGuests] = useState<any[]>([])
  const [formData, setFormData] = useState({
    place_card_name: '',
    dietary_requirements: [] as string[],
    dietary_other: '',
    alcohol_preference: 'alcoholic',
  })
  const [showDietaryOther, setShowDietaryOther] = useState(false)
  const [selectedSeatId, setSelectedSeatId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState(false)
  const [seatInfo, setSeatInfo] = useState<{
    tableNumber: number
    seatNumber: number
  } | null>(null)
  const [showChangeSeatConfirm, setShowChangeSeatConfirm] = useState(false)

  const dietaryOptions = ['Vegetarian', 'Vegan', 'Halal', 'Kosher', 'Gluten free', 'Lactose Intolerant']
  const pollIntervalRef = useRef<NodeJS.Timeout | null>(null)

  // Check authentication on mount
  useEffect(() => {
    const checkAuth = async () => {
      const { data } = await supabase.auth.getSession()
      
      if (!data.session) {
        router.push('/login')
        return
      }
      
      setAuthChecked(true)
    }

    checkAuth()
  }, [router])

  // Fetch tables on mount
  useEffect(() => {
    if (!authChecked) return

    async function loadTables() {
      try {
        const { data } = await supabase.auth.getSession()
        if (!data.session) {
          router.push('/login')
          return
        }

        const response = await fetch('/api/tables/list', {
          headers: {
            Authorization: `Bearer ${data.session.access_token}`,
          },
          cache: 'no-store',
        })
        const responseData = await response.json()
        
        if (!response.ok) {
          throw new Error(responseData.error || 'Failed to fetch tables')
        }
        
        setTables(responseData.tables)
      } catch (err) {
        setError('Failed to load tables')
        console.error(err)
      }
    }

    loadTables()
    
    // Reload every 30 seconds to keep occupancy fresh while reducing API calls
    const interval = setInterval(loadTables, 30000)
    pollIntervalRef.current = interval
    return () => clearInterval(interval)
  }, [authChecked, router])

  // Fetch guest data on mount
  useEffect(() => {
    async function loadGuest() {
      try {
        const { data } = await supabase.auth.getSession()
        if (!data.session) return

        const response = await fetch('/api/guests/profile', {
          headers: {
            Authorization: `Bearer ${data.session.access_token}`,
          },
        })

        if (response.ok) {
          const guest = await response.json()
          setGuestData(guest)
          if (guest) {
            // Parse dietary_requirement into array
            const dietaryReqs = guest.dietary_requirement
              ? guest.dietary_requirement.split(', ').filter((d: string) => d)
              : []
            
            setFormData({
              place_card_name: guest.place_card_name || '',
              dietary_requirements: dietaryReqs,
              dietary_other: guest.dietary_other || '',
              alcohol_preference: guest.alcohol_preference || 'alcoholic',
            })
            setShowDietaryOther(!!guest.dietary_other)

            // If guest has a seat, fetch seat info
            if (guest.seat_id) {
              const seatInfoResponse = await fetch('/api/guests/seat-info', {
                headers: {
                  Authorization: `Bearer ${data.session.access_token}`,
                },
              })
              if (seatInfoResponse.ok) {
                const seatInfoData = await seatInfoResponse.json()
                if (seatInfoData && seatInfoData.table_number && seatInfoData.seat_number) {
                  setSeatInfo({
                    tableNumber: seatInfoData.table_number,
                    seatNumber: seatInfoData.seat_number,
                  })
                }
              }
            }
          }
        }
      } catch (err) {
        console.error('Failed to load guest data:', err)
      } finally {
        setLoading(false)
      }
    }

    loadGuest()
  }, [])

  // Fetch seats when table selected
  useEffect(() => {
    if (!selectedTable) return

    async function loadSeats() {
      try {
        const { data: session } = await supabase.auth.getSession()
        if (!session.session) return
        
        const response = await fetch(`/api/seats/select?table_id=${selectedTable}`, {
          headers: {
            Authorization: `Bearer ${session.session.access_token}`,
          },
        })
        const data = await response.json()
        setSeats(data.seats)
      } catch (err) {
        setError('Failed to load seats')
        console.error(err)
      }
    }

    loadSeats()
  }, [selectedTable])

  // Stop polling once seat is assigned
  useEffect(() => {
    if (seatInfo && pollIntervalRef.current) {
      clearInterval(pollIntervalRef.current)
      pollIntervalRef.current = null
    }
  }, [seatInfo])

  const handleSelectSeat = (seatId: string) => {
    setSelectedSeatId(seatId)
    setFormVisible(true)
    setError(null)
  }

  const handleFormChange = (field: string, value: string) => {
    setFormData((prev) => ({
      ...prev,
      [field]: value,
    }))
  }

  const toggleDietaryRequirement = (requirement: string) => {
    setFormData((prev) => ({
      ...prev,
      dietary_requirements: prev.dietary_requirements.includes(requirement)
        ? prev.dietary_requirements.filter((d) => d !== requirement)
        : [...prev.dietary_requirements, requirement],
    }))
  }

  const openTableModal = async () => {
    console.log('Opening table modal, seatInfo:', seatInfo)
    if (!seatInfo?.tableNumber) {
      setError('Unable to load table info')
      return
    }
    try {
      // Find the table ID by table number from cached tables
      const currentTable = tables.find(t => t.table_number === seatInfo.tableNumber)
      if (!currentTable) {
        console.error(`Table with number ${seatInfo.tableNumber} not found in:`, tables.map(t => t.table_number))
        setError(`Table ${seatInfo.tableNumber} not found`)
        return
      }

      const { data: session } = await supabase.auth.getSession()
      if (!session.session) return
      
      const response = await fetch(`/api/tables/guests?table_id=${currentTable.id}`, {
        headers: {
          Authorization: `Bearer ${session.session.access_token}`,
        },
      })
      if (!response.ok) {
        throw new Error('Failed to fetch table guests')
      }
      const data = await response.json()
      console.log('Table guests:', data)
      setTableGuests(data.guests || [])
      setShowTableModal(true)
    } catch (err) {
      console.error('Failed to load table guests:', err)
      setError(err instanceof Error ? err.message : 'Failed to load table')
    }
  }

  const handleAssignSeat = async () => {
    if (!selectedSeatId) return
    if (loading) return // Prevent duplicate submissions

    try {
      setLoading(true)
      setError(null)

      const { data: session } = await supabase.auth.getSession()
      if (!session.session) {
        setError('Not authenticated')
        return
      }

      // First update guest profile
      const profileResponse = await fetch('/api/guests/profile', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.session.access_token}`,
        },
        body: JSON.stringify({
          name: formData.place_card_name,
          place_card_name: formData.place_card_name,
          dietary_requirement: formData.dietary_requirements.length > 0 
            ? formData.dietary_requirements.join(', ')
            : null,
          dietary_other: formData.dietary_other || null,
          alcohol_preference: formData.alcohol_preference,
        }),
      })

      if (!profileResponse.ok) {
        throw new Error('Failed to update profile')
      }

      // Then assign seat
      const seatResponse = await fetch('/api/seats/select', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.session.access_token}`,
        },
        body: JSON.stringify({ seat_id: selectedSeatId }),
      })

      if (!seatResponse.ok) {
        const err = await seatResponse.json()
        throw new Error(err.error || 'Failed to assign seat')
      }

      setSuccess(true)
      setFormVisible(false)
      setSelectedSeatId(null)

      // Reload guest data (tables are already polling)
      const guestResponse = await fetch('/api/guests/profile', {
        headers: {
          Authorization: `Bearer ${session.session.access_token}`,
        },
      })
      if (guestResponse.ok) {
        const guest = await guestResponse.json()
        setGuestData(guest)
        console.log('Guest data:', guest)

        // Load seat info
        if (guest.seat_id) {
          console.log('Guest has seat_id:', guest.seat_id)
          const seatInfoResponse = await fetch('/api/guests/seat-info', {
            headers: {
              Authorization: `Bearer ${session.session.access_token}`,
            },
          })
          console.log('Seat info response status:', seatInfoResponse.status)
          if (seatInfoResponse.ok) {
            const seatInfoData = await seatInfoResponse.json()
            console.log('Raw seat info data:', seatInfoData)
            if (seatInfoData && seatInfoData.table_number && seatInfoData.seat_number) {
              const seatInfo = {
                tableNumber: seatInfoData.table_number,
                seatNumber: seatInfoData.seat_number,
              }
              console.log('Setting seatInfo to:', seatInfo)
              setSeatInfo(seatInfo)
              // NOW clear the selected table after confirming seat info is set
              setSelectedTable(null)
              setSeats([])
            } else {
              console.warn('Seat info data missing required fields:', seatInfoData)
            }
          } else {
            console.error('Seat info response not ok:', await seatInfoResponse.text())
          }
        } else {
          console.warn('Guest has no seat_id')
        }
      } else {
        console.error('Guest response not ok:', await guestResponse.text())
      }

      // Hide success message after 2 seconds
      setTimeout(() => {
        setSuccess(false)
      }, 5000)
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to assign seat'
      )
      console.error(err)
    } finally {
      setLoading(false)
    }
  }

  const handleUnassignSeat = async () => {
    if (!guestData?.seat_id) return
    if (loading) return

    try {
      setLoading(true)
      setError(null)

      const { data: session } = await supabase.auth.getSession()
      if (!session.session) {
        setError('Not authenticated')
        return
      }

      const response = await fetch('/api/seats/select', {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.session.access_token}`,
        },
        body: JSON.stringify({ seat_id: guestData.seat_id }),
      })

      if (!response.ok) {
        const err = await response.json()
        throw new Error(err.error || 'Failed to remove seat')
      }

      setSuccess(true)
      setSeatInfo(null)

      // Reload guest data first
      const guestResponse = await fetch('/api/guests/profile', {
        headers: {
          Authorization: `Bearer ${session.session.access_token}`,
        },
      })
      if (guestResponse.ok) {
        const guest = await guestResponse.json()
        setGuestData(guest)
      }

      // Reload tables to update occupancy
      const { data: sessionData } = await supabase.auth.getSession()
      if (sessionData.session) {
        const tablesResponse = await fetch('/api/tables/list', {
          headers: {
            Authorization: `Bearer ${sessionData.session.access_token}`,
          },
          cache: 'no-store',
        })
        const tablesData = await tablesResponse.json()
        setTables(tablesData.tables)
      }

      setTimeout(() => {
        setSuccess(false)
      }, 5000)
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to remove seat'
      )
      console.error(err)
    } finally {
      setLoading(false)
    }
  }

  if (loading && tables.length === 0) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-foreground mb-4">
            Loading seating information...
          </h1>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-background py-12 px-4">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="mb-12">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4 mb-6">
            <div className="text-center sm:text-left flex-1">
              <h1 className="text-4xl font-bold text-foreground mb-2">
                Summer Ball Seating
              </h1>
              <p className="text-muted-foreground">
                Select your seat for May 8th at 6pm
              </p>
            </div>
            <Link
              href="/logout"
              className="px-4 py-2 rounded-lg bg-destructive hover:bg-destructive/80 text-destructive-foreground font-medium transition-colors whitespace-nowrap flex-shrink-0"
            >
              Logout
            </Link>
          </div>
        </div>

        {/* Status Messages */}
        {error && (
          <div className="mb-6 rounded-lg bg-destructive/10 border border-destructive p-4">
            <p className="text-destructive">{error}</p>
          </div>
        )}

        {success && (
          <div className="mb-6 rounded-lg bg-green-50 border border-green-200 p-4">
            <p className="text-green-700">
              ✓ Seat assigned successfully!
            </p>
          </div>
        )}

        {/* Current Seat */}
        {guestData?.seat_id && seatInfo && (
          <div className="mb-6 flex justify-center">
            {!editingSeatedInfo ? (
              // View Mode
              <div className="bg-gradient-to-r from-primary to-secondary rounded-lg shadow-2xl p-8 max-w-2xl w-full text-white border-4 border-white/80">
                <div className="mb-6">
                  <p className="text-sm uppercase tracking-wide text-white/80 mb-2 text-center">Your Seating Confirmation</p>
                  <h2 className="text-4xl font-bold mb-4 text-white text-center">{formData.place_card_name}</h2>
                  <div className="flex items-center justify-center gap-6 mt-4">
                    <div className="bg-white bg-opacity-20 rounded-lg px-6 py-4 text-center">
                      <p className="text-sm text-white/80">Table</p>
                      <p className="text-4xl font-bold text-white">{seatInfo.tableNumber}</p>
                    </div>
                    <div className="bg-white bg-opacity-20 rounded-lg px-6 py-4 text-center">
                      <p className="text-sm text-white/80">Seat</p>
                      <p className="text-4xl font-bold text-white">{seatInfo.seatNumber}</p>
                    </div>
                  </div>
                </div>

                <div className="bg-white bg-opacity-10 rounded-lg p-4 mb-6 space-y-3">
                  {formData.dietary_requirements.length > 0 && (
                    <div>
                      <p className="text-sm text-white/80 mb-1">Dietary Requirements</p>
                      <p className="font-medium text-white">{formData.dietary_requirements.join(', ')}</p>
                    </div>
                  )}
                  {formData.dietary_other && (
                    <div>
                      <p className="text-sm text-white/80 mb-1">Special Requirements</p>
                      <p className="font-medium text-white">{formData.dietary_other}</p>
                    </div>
                  )}
                  <div>
                    <p className="text-sm text-white/80 mb-1">Drink Preference</p>
                    <p className="font-medium text-white capitalize">
                      {formData.alcohol_preference === 'alcoholic' ? 'Alcoholic drinks' : 'Non-alcoholic drinks'}
                    </p>
                  </div>
                </div>

                {guestData?.is_locked && (
                  <div className="mb-4 p-4 bg-blue-500/20 border-2 border-blue-400 rounded-lg">
                    <p className="text-sm text-blue-100">🔒 Your selections have been locked by the organizers and can no longer be modified.</p>
                  </div>
                )}

                <div className="grid grid-cols-2 md:grid-cols-4 gap-2 md:gap-3">
                  <button
                    onClick={() => setEditingSeatedInfo(true)}
                    disabled={guestData?.is_locked || loading}
                    className="px-3 md:px-4 py-2 md:py-3 rounded-lg bg-gray-100 hover:bg-gray-200 disabled:bg-gray-300 disabled:cursor-not-allowed text-gray-900 font-semibold transition-colors text-sm md:text-base"
                  >
                    Edit
                  </button>
                  <button
                    onClick={openTableModal}
                    className="px-3 md:px-4 py-2 md:py-3 rounded-lg bg-secondary hover:bg-secondary/80 text-white font-semibold transition-colors text-sm md:text-base"
                  >
                    View Table
                  </button>
                  <button
                    onClick={() => setShowChangeSeatConfirm(true)}
                    disabled={guestData?.is_locked || loading}
                    className="px-3 md:px-4 py-2 md:py-3 rounded-lg bg-destructive hover:bg-destructive/80 disabled:bg-gray-300 disabled:cursor-not-allowed text-destructive-foreground font-semibold transition-colors text-sm md:text-base"
                  >
                    {loading ? 'Changing...' : 'Change'}
                  </button>
                  <button
                    onClick={() => {
                      setGuestData(null)
                      setSeatInfo(null)
                      setSelectedTable(null)
                      setSeats([])
                      router.push('/logout')
                    }}
                    className="px-3 md:px-4 py-2 md:py-3 rounded-lg bg-primary hover:bg-primary/80 text-primary-foreground font-semibold transition-colors text-sm md:text-base"
                  >
                    Done
                  </button>
                </div>
              </div>
            ) : (
              // Edit Mode
              <div className="bg-white rounded-lg shadow-xl p-8 max-w-2xl w-full">
                <h3 className="text-2xl font-bold text-gray-900 mb-6 text-center">Update Your Details</h3>

                <div className="space-y-4 mb-6">
                  <div>
                    <label className="block text-sm font-medium text-gray-900 mb-2">
                      Name for Place Card *
                    </label>
                    <input
                      type="text"
                      value={formData.place_card_name}
                      onChange={(e) =>
                        handleFormChange('place_card_name', e.target.value)
                      }
                      className="w-full px-3 py-2 border border-gray-300 rounded-md text-gray-900"
                      placeholder="e.g., John Smith"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-900 mb-3">
                      Dietary Requirements
                    </label>
                    <div className="space-y-2">
                      {dietaryOptions.map((option) => (
                        <label key={option} className="flex items-center">
                          <input
                            type="checkbox"
                            checked={formData.dietary_requirements.includes(option)}
                            onChange={() => toggleDietaryRequirement(option)}
                            className="w-4 h-4 text-primary rounded focus:ring-primary"
                          />
                          <span className="ml-2 text-sm text-gray-900">{option}</span>
                        </label>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="flex items-center">
                      <input
                        type="checkbox"
                        checked={showDietaryOther}
                        onChange={() => {
                          if (showDietaryOther) {
                            // Unchecking: clear the text
                            setFormData((prev) => ({ ...prev, dietary_other: '' }))
                            setShowDietaryOther(false)
                          } else {
                            // Checking: show the textbox
                            setShowDietaryOther(true)
                            // Focus the input after state updates
                            setTimeout(() => {
                              const input = document.querySelector('input[placeholder="e.g., Nut allergy"]') as HTMLInputElement
                              if (input) input.focus()
                            }, 0)
                          }
                        }}
                        className="w-4 h-4 text-primary rounded focus:ring-primary"
                      />
                      <span className="ml-2 text-sm text-gray-900">Other dietary requirement</span>
                    </label>
                    {showDietaryOther && (
                      <input
                        type="text"
                        value={formData.dietary_other}
                        onChange={(e) =>
                          handleFormChange('dietary_other', e.target.value)
                        }
                        className="mt-2 w-full px-3 py-2 border border-gray-300 rounded-md text-sm text-gray-900"
                        placeholder="e.g., Nut allergy"
                      />
                    )}
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-900 mb-2">
                      Drink Preference
                    </label>
                    <select
                      value={formData.alcohol_preference}
                      onChange={(e) =>
                        handleFormChange('alcohol_preference', e.target.value)
                      }
                      className="w-full px-3 py-2 border border-gray-300 rounded-md text-gray-900"
                    >
                      <option value="alcoholic">Alcoholic drinks</option>
                      <option value="non-alcoholic">Non-alcoholic drinks</option>
                    </select>
                  </div>
                </div>

                <div className="flex gap-3">
                  <button
                    onClick={() => setEditingSeatedInfo(false)}
                    className="flex-1 px-4 py-2 rounded bg-gray-300 hover:bg-gray-400 text-gray-900 font-medium"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={async () => {
                      // Save changes
                      try {
                        const { data: session } = await supabase.auth.getSession()
                        if (!session.session) return

                        const response = await fetch('/api/guests/profile', {
                          method: 'POST',
                          headers: {
                            'Content-Type': 'application/json',
                            Authorization: `Bearer ${session.session.access_token}`,
                          },
                          body: JSON.stringify({
                            name: formData.place_card_name,
                            place_card_name: formData.place_card_name,
                            dietary_requirement: formData.dietary_requirements.length > 0 
                              ? formData.dietary_requirements.join(', ')
                              : null,
                            dietary_other: formData.dietary_other || null,
                            alcohol_preference: formData.alcohol_preference,
                          }),
                        })

                        if (response.ok) {
                          setEditingSeatedInfo(false)
                          setSuccess(true)
                          setTimeout(() => setSuccess(false), 5000)
                        }
                      } catch (err) {
                        setError('Failed to save changes')
                        console.error(err)
                      }
                    }}
                    disabled={!formData.place_card_name || (showDietaryOther && !formData.dietary_other.trim())}
                    className="flex-1 px-4 py-2 rounded bg-primary hover:bg-primary/80 disabled:opacity-50 text-primary-foreground font-medium"
                  >
                    Save Changes
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {!selectedTable ? (
          // Table Selection
          guestData?.seat_id ? (
            <div className="text-center py-12">
              <p className="text-muted-foreground mb-6">
                You have already selected your seat. Click "Change Seat" above to select a different one.
              </p>
            </div>
          ) : (
            <div>
              <h2 className="text-2xl font-bold text-foreground mb-6">
                Select a Table
              </h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4 justify-items-center px-2">
              {tables.map((table) => (
                <button
                  key={table.id}
                  onClick={() => setSelectedTable(table.id)}
                  className={`h-40 w-40 rounded-full border-2 transition-all flex flex-col items-center justify-center ${
                    table.is_reserved
                      ? 'border-border bg-muted cursor-not-allowed opacity-50'
                      : table.available_seats > 0
                      ? 'border-secondary bg-card hover:bg-muted cursor-pointer'
                      : 'border-border bg-muted cursor-not-allowed opacity-50'
                  }`}
                  disabled={table.available_seats === 0 || table.is_reserved}
                >
                  <div className="text-3xl font-bold text-foreground">
                    Table {table.table_number}
                  </div>
                  {table.is_reserved ? (
                    <div className="text-xs text-muted-foreground mt-2 font-semibold">
                      Reserved for staff
                    </div>
                  ) : (
                    <>
                      <div className="text-sm text-muted-foreground mt-2">
                        {table.occupied_seats}/{table.max_seats}
                      </div>
                      <div className="text-xs text-muted-foreground/70 mt-1">
                        {table.available_seats} available
                      </div>
                    </>
                  )}
                </button>
              ))}
            </div>
            </div>
          )
        ) : (
          // Seat Selection
          <div>
            <div className="mb-8 flex items-center gap-4">
              <button
                onClick={async () => {
                  setSelectedTable(null)
                  setSeats([])
                  // Reload tables to get fresh occupancy
                  try {
                    const response = await fetch('/api/tables/list', { cache: 'no-store' })
                    const data = await response.json()
                    setTables(data.tables)
                  } catch (err) {
                    console.error('Failed to reload tables:', err)
                  }
                }}
                className="px-4 py-2 rounded bg-muted hover:bg-muted/80 text-foreground font-medium"
              >
                ← Back to Tables
              </button>
              <h2 className="text-4xl font-bold text-foreground">
                Table {tables.find((t) => t.id === selectedTable)?.table_number}
                <span className="text-muted-foreground"> — Select Your Seat</span>
              </h2>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 px-2 sm:px-4">
              {/* Left Column: Circular Table */}
              <div className="lg:col-span-2 flex justify-center">
                <div className="relative mx-auto" style={{ width: '500px', height: '500px', maxWidth: '90vw', aspectRatio: '1' }}>
                  <div className="absolute inset-0 border-4 border-dashed border-secondary/30 rounded-full flex items-center justify-center">
                    <div className="text-center">
                      <p className="text-2xl font-bold text-muted-foreground">Table {tables.find((t) => t.id === selectedTable)?.table_number}</p>
                    </div>
                  </div>
                  {seats.map((seat, index) => {
                    const angle = (index * 360) / seats.length;
                    const radius = 180;
                    const x = Math.cos((angle - 90) * (Math.PI / 180)) * radius;
                    const y = Math.sin((angle - 90) * (Math.PI / 180)) * radius;
                    
                    return (
                      <div key={seat.id}>
                        <button
                          onClick={() => handleSelectSeat(seat.id)}
                          disabled={seat.guest_id !== null}
                          className={`absolute w-16 h-16 rounded-full border-2 transition-all font-medium flex items-center justify-center flex-col ${
                            seat.guest_id
                              ? 'border-destructive bg-destructive/10 cursor-not-allowed'
                              : selectedSeatId === seat.id
                              ? 'border-accent bg-accent/20'
                              : 'border-secondary bg-card hover:bg-muted cursor-pointer'
                          }`}
                          style={{
                            left: '50%',
                            top: '50%',
                            transform: `translate(calc(-50% + ${x}px), calc(-50% + ${y}px))`,
                          }}
                        >
                          <div className="text-lg font-bold">
                            {seat.seat_number}
                          </div>
                        </button>
                        <div
                          className="absolute text-center"
                          style={{
                            left: '50%',
                            top: '50%',
                            width: '100px',
                            transform: `translate(calc(-50% + ${x}px), calc(-50% + ${y + 50}px))`,
                            fontSize: 'clamp(9px, 2.5vw, 12px)',
                            lineHeight: '1.2',
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                          }}
                        >
                          {selectedSeatId === seat.id ? (
                            <div className="text-accent font-semibold">Selected</div>
                          ) : seat.guest_id ? (
                            <div className="text-foreground/60 font-semibold">{seat.guests?.place_card_name || 'Reserved'}</div>
                          ) : (
                            <div className="text-muted-foreground">Available</div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Right Column: Form */}
              <div className="lg:col-span-1">
                {formVisible && selectedSeatId ? (
                  <div className="bg-white rounded-lg shadow-lg p-6 sticky top-4">
                    <h3 className="text-xl font-bold text-gray-900 mb-4">
                      Your Details
                    </h3>

                    <div className="space-y-4">
                      <div>
                        <label className="block text-sm font-medium text-gray-900 mb-1">
                          Name for Place Card *
                        </label>
                        <input
                          type="text"
                          value={formData.place_card_name}
                          onChange={(e) =>
                            handleFormChange('place_card_name', e.target.value)
                          }
                          className="w-full px-3 py-2 border border-gray-300 rounded-md text-gray-900"
                          placeholder="e.g., John Smith"
                        />
                      </div>

                      <div>
                        <label className="block text-sm font-medium text-gray-900 mb-3">
                          Dietary Requirements
                        </label>
                        <div className="space-y-2">
                          {dietaryOptions.map((option) => (
                            <label key={option} className="flex items-center">
                              <input
                                type="checkbox"
                                checked={formData.dietary_requirements.includes(option)}
                                onChange={() => toggleDietaryRequirement(option)}
                                className="w-4 h-4 text-primary rounded focus:ring-primary"
                              />
                              <span className="ml-2 text-sm text-gray-900">{option}</span>
                            </label>
                          ))}
                        </div>
                      </div>

                      <div>
                        <label className="flex items-center">
                          <input
                            type="checkbox"
                            checked={showDietaryOther}
                            onChange={() => {
                              if (showDietaryOther) {
                                // Unchecking: clear the text
                                setFormData((prev) => ({ ...prev, dietary_other: '' }))
                                setShowDietaryOther(false)
                              } else {
                                // Checking: show the textbox
                                setShowDietaryOther(true)
                              }
                            }}
                            className="w-4 h-4 text-primary rounded focus:ring-primary"
                          />
                          <span className="ml-2 text-sm text-gray-900">Other dietary requirement</span>
                        </label>
                        {showDietaryOther && (
                          <input
                            type="text"
                            value={formData.dietary_other}
                            onChange={(e) =>
                              handleFormChange('dietary_other', e.target.value)
                            }
                            className="mt-2 w-full px-3 py-2 border border-gray-300 rounded-md text-sm text-gray-900"
                            placeholder="e.g., Nut allergy"
                            autoFocus
                          />
                        )}
                      </div>

                      <div>
                        <label className="block text-sm font-medium text-gray-900 mb-1">
                          Alcohol Preference *
                        </label>
                        <select
                          value={formData.alcohol_preference}
                          onChange={(e) =>
                            handleFormChange('alcohol_preference', e.target.value)
                          }
                          className="w-full px-3 py-2 border border-gray-300 rounded-md text-gray-900"
                        >
                          <option value="alcoholic">Alcoholic drinks</option>
                          <option value="non-alcoholic">Non-alcoholic drinks</option>
                        </select>
                      </div>
                    </div>

                    <div className="mt-6 flex gap-2">
                      <button
                        onClick={() => {
                          setFormVisible(false)
                          setSelectedSeatId(null)
                        }}
                        disabled={loading}
                        className="flex-1 px-4 py-2 rounded bg-gray-300 hover:bg-gray-400 disabled:bg-gray-400 disabled:cursor-not-allowed text-gray-900 font-medium"
                      >
                        Cancel
                      </button>
                      <button
                        onClick={handleAssignSeat}
                        disabled={!formData.place_card_name || loading || (showDietaryOther && !formData.dietary_other.trim())}
                        className="flex-1 px-4 py-2 rounded bg-primary hover:bg-primary/80 disabled:opacity-50 disabled:cursor-not-allowed text-primary-foreground font-medium flex items-center justify-center gap-2"
                      >
                        {loading && (
                          <svg className="w-4 h-4 animate-spin" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                          </svg>
                        )}
                        {loading ? 'Confirming...' : 'Confirm Seat'}
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="bg-muted rounded-lg p-6 text-center text-muted-foreground sticky top-4">
                    <p>Select a seat to fill in your details</p>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Table Modal */}
        {showTableModal && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-lg shadow-2xl max-w-md w-full">
              <div className="bg-primary text-primary-foreground p-6">
                <h2 className="text-2xl font-bold">Table {seatInfo?.tableNumber}</h2>
                <p className="text-primary-foreground/80 mt-1">{tableGuests.length} guests</p>
              </div>

              <div className="p-6 max-h-96 overflow-y-auto">
                {tableGuests.length === 0 ? (
                  <p className="text-gray-600 text-center py-8">No guests at this table yet</p>
                ) : (
                  <div className="space-y-3">
                    {tableGuests.map((guest) => (
                      <div
                        key={guest.guest_id}
                        className={`p-4 rounded-lg border-2 ${
                          guest.guest?.id === guestData?.id
                            ? 'border-secondary bg-blue-50'
                            : 'border-gray-200 bg-gray-50'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <div>
                            <p className="font-semibold text-gray-900">
                              {guest.guest?.place_card_name || 'Guest'}
                              {guest.guest?.id === guestData?.id && (
                                <span className="ml-2 text-xs font-bold text-secondary">(You)</span>
                              )}
                            </p>
                          </div>
                          <div className="text-right">
                            <p className="text-sm text-gray-600">Seat {guest.seat_number}</p>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="border-t border-gray-200 p-4 flex gap-3">
                <button
                  onClick={() => setShowTableModal(false)}
                  className="flex-1 px-4 py-2 rounded-lg bg-gray-200 hover:bg-gray-300 text-gray-900 font-medium transition-colors"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Change Seat Confirmation Modal */}
        {showChangeSeatConfirm && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-lg shadow-2xl max-w-md w-full">
              <div className="p-6">
                <h2 className="text-2xl font-bold text-gray-900 mb-4">
                  Change Your Seat?
                </h2>
                <p className="text-gray-700 mb-6">
                  By changing your seat, you will be unassigned from your current seat at Table {seatInfo?.tableNumber}, Seat {seatInfo?.seatNumber}. You'll need to select a new seat.
                </p>
                <p className="text-sm text-gray-600 mb-6">
                  This action cannot be undone until you select a new seat.
                </p>
              </div>

              <div className="border-t border-gray-200 p-4 flex gap-3">
                <button
                  onClick={() => setShowChangeSeatConfirm(false)}
                  className="flex-1 px-4 py-2 rounded-lg bg-gray-300 hover:bg-gray-400 text-gray-900 font-medium transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={() => {
                    setShowChangeSeatConfirm(false)
                    handleUnassignSeat()
                  }}
                  disabled={loading}
                  className="flex-1 px-4 py-2 rounded-lg bg-destructive hover:bg-destructive/80 disabled:bg-gray-300 text-destructive-foreground font-medium transition-colors"
                >
                  {loading ? 'Changing...' : 'Yes, Change Seat'}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
