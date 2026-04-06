import { createClient } from '@supabase/supabase-js'
import { NextResponse } from 'next/server'

export const revalidate = 0 // Disable caching for this API route

export async function GET() {
  try {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
    const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY

    if (!supabaseUrl || !supabaseKey) {
      return NextResponse.json(
        { error: 'Missing Supabase configuration' },
        { status: 500 }
      )
    }

    const supabase = createClient(supabaseUrl, supabaseKey)

    // Get all tables
    const { data: tables, error: tablesError } = await supabase
      .from('tables')
      .select('id, table_number, max_seats, is_reserved')
      .order('table_number', { ascending: true })

    if (tablesError) throw tablesError

    // Get all seats with their table_id and guest_id
    const { data: seats, error: seatsError } = await supabase
      .from('seats')
      .select('id, table_id, guest_id')

    if (seatsError) throw seatsError

    // Calculate occupancy by counting non-null guest_id
    const occupancy: { [key: string]: number } = {}
    ;(tables || []).forEach((table) => {
      occupancy[table.id] = 0
    })

    ;(seats || []).forEach((seat) => {
      if (seat && seat.guest_id) {
        const tableId = (seat as any).table_id
        if (tableId && occupancy[tableId] !== undefined) {
          occupancy[tableId]++
        }
      }
    })

    // Format response
    const tablesWithOccupancy = (tables || []).map((table) => ({
      id: table.id,
      table_number: table.table_number,
      max_seats: table.max_seats,
      occupied_seats: occupancy[table.id] || 0,
      available_seats: table.max_seats - (occupancy[table.id] || 0),
      is_reserved: table.is_reserved || false,
    }))

    const response = NextResponse.json({ tables: tablesWithOccupancy })
    response.headers.set('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate')
    response.headers.set('Pragma', 'no-cache')
    response.headers.set('Expires', '0')
    return response
  } catch (error) {
    console.error('Error fetching tables:', error)
    return NextResponse.json(
      { error: 'Failed to fetch tables' },
      { status: 500 }
    )
  }
}
