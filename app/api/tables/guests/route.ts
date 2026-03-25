import { createClient } from '@supabase/supabase-js'
import { NextRequest, NextResponse } from 'next/server'
import { checkRateLimit, getResetTime } from '@/lib/rateLimit'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!

export async function GET(request: NextRequest) {
  try {
    const authHeader = request.headers.get('Authorization')
    if (!authHeader?.startsWith('Bearer ')) {
      return NextResponse.json(
        { error: 'Missing authorization header' },
        { status: 401 }
      )
    }

    const token = authHeader.substring(7)
    const supabase = createClient(supabaseUrl, supabaseKey, {
      global: {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      },
    })

    // Get current user
    const { data: userData, error: userError } = await supabase.auth.getUser()
    if (userError || !userData.user) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      )
    }

    // Check rate limit
    if (!checkRateLimit(userData.user.id)) {
      const resetTime = getResetTime(userData.user.id)
      return NextResponse.json(
        { 
          error: 'Too many requests. Please try again later.',
          retryAfter: resetTime,
        },
        { 
          status: 429,
          headers: {
            'Retry-After': resetTime.toString(),
          },
        }
      )
    }

    // Get table_id from query params
    const { searchParams } = new URL(request.url)
    const tableId = searchParams.get('table_id')
    
    if (!tableId) {
      return NextResponse.json(
        { error: 'table_id query parameter is required' },
        { status: 400 }
      )
    }

    // Get all seats for this table with guest information
    const { data: seats, error: seatsError } = await supabase
      .from('seats')
      .select(`
        id,
        seat_number,
        guest_id,
        guests:guest_id (
          id,
          place_card_name,
          dietary_requirement,
          dietary_other,
          alcohol_preference
        )
      `)
      .eq('table_id', tableId)
      .order('seat_number', { ascending: true })

    if (seatsError) {
      throw seatsError
    }

    // Transform the response to match expected structure
    const guests = seats
      .filter(seat => seat.guest_id !== null)
      .map(seat => ({
        guest_id: seat.guest_id,
        seat_number: seat.seat_number,
        guest: Array.isArray(seat.guests) ? seat.guests[0] : seat.guests,
      }))

    return NextResponse.json({ guests })
  } catch (error) {
    console.error('Error fetching table guests:', error)
    return NextResponse.json(
      { error: 'Failed to fetch table guests' },
      { status: 500 }
    )
  }
}
