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

    // Get guest's seat_id
    const { data: guest, error: guestError } = await supabase
      .from('guests')
      .select('seat_id')
      .eq('user_id', userData.user.id)
      .single()

    if (guestError && guestError.code !== 'PGRST116') {
      throw guestError
    }

    if (!guest || !guest.seat_id) {
      return NextResponse.json(null)
    }

    // Get the seat details (using explicit relationship)
    const { data: seat, error: seatError } = await supabase
      .from('seats')
      .select(`
        id,
        seat_number,
        table_id,
        tables!table_id (
          id,
          table_number
        )
      `)
      .eq('id', guest.seat_id)
      .single()

    if (seatError) {
      throw seatError
    }

    if (!seat) {
      return NextResponse.json(null)
    }

    return NextResponse.json({
      seat_id: guest.seat_id,
      seat_number: seat.seat_number,
      table_number: (seat.tables as any)?.table_number,
      table_id: seat.table_id,
    })
  } catch (error) {
    console.error('Error fetching seat info:', error)
    return NextResponse.json(
      { error: 'Failed to fetch seat info' },
      { status: 500 }
    )
  }
}
