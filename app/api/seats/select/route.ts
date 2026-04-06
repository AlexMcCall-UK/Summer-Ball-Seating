import { createClient } from '@supabase/supabase-js'
import { NextRequest, NextResponse } from 'next/server'
import { checkRateLimit, getResetTime } from '@/lib/rateLimit'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!

export async function GET(request: NextRequest) {
  try {
    // Get table_id from query params
    const tableId = request.nextUrl.searchParams.get('table_id')
    if (!tableId) {
      return NextResponse.json(
        { error: 'table_id is required' },
        { status: 400 }
      )
    }

    const supabase = createClient(supabaseUrl, supabaseKey)

    // Get all seats for this table
    const { data: seats, error: seatsError } = await supabase
      .from('seats')
      .select('id, seat_number, guest_id')
      .eq('table_id', tableId)
      .order('seat_number', { ascending: true })

    if (seatsError) throw seatsError

    // Get all guests (public place card names only)
    // Note: We fetch all guests and filter client-side to avoid RLS issues
    const { data: allGuests, error: guestsError } = await supabase
      .from('guests')
      .select('id, place_card_name')

    if (guestsError) throw guestsError

    // Create a map of guest_id -> guest data
    const guestMap = new Map(allGuests?.map(g => [g.id, g]) ?? [])

    // Merge guest data into seats
    const seatsWithGuests = seats.map(seat => ({
      ...seat,
      guests: seat.guest_id ? guestMap.get(seat.guest_id) : null,
    }))

    return NextResponse.json({ seats: seatsWithGuests })
  } catch (error) {
    console.error('Error fetching seats:', error)
    return NextResponse.json(
      { error: 'Failed to fetch seats' },
      { status: 500 }
    )
  }
}

export async function POST(request: NextRequest) {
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

    // Check rate limit (strict limit for seat assignments)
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

    const { seat_id } = await request.json()
    if (!seat_id) {
      return NextResponse.json(
        { error: 'seat_id is required' },
        { status: 400 }
      )
    }

    // Get the seat and verify it's available
    const { data: seat, error: seatError } = await supabase
      .from('seats')
      .select('id, guest_id, table_id')
      .eq('id', seat_id)
      .single()

    if (seatError) throw seatError

    if (seat.guest_id) {
      return NextResponse.json(
        { error: 'Seat is already taken' },
        { status: 409 }
      )
    }

    // Check if table is reserved for staff
    const { data: table, error: tableError } = await supabase
      .from('tables')
      .select('is_reserved')
      .eq('id', seat.table_id)
      .single()

    if (tableError) throw tableError

    if (table.is_reserved) {
      return NextResponse.json(
        { error: 'This table is reserved for staff' },
        { status: 403 }
      )
    }

    // Get or create the guest record
    const { data: existingGuest, error: guestCheckError } = await supabase
      .from('guests')
      .select('id, is_locked')
      .eq('user_id', userData.user.id)
      .single()

    if (guestCheckError && guestCheckError.code !== 'PGRST116') {
      throw guestCheckError
    }

    // Check if guest is locked
    if (existingGuest && existingGuest.is_locked) {
      return NextResponse.json(
        { error: 'Your selections are locked and cannot be modified' },
        { status: 403 }
      )
    }

    let guestId: string

    if (existingGuest) {
      guestId = existingGuest.id
      
      // If guest already has a seat, remove them from it
      const { data: currentSeat } = await supabase
        .from('seats')
        .select('id')
        .eq('guest_id', guestId)
        .single()

      if (currentSeat) {
        await supabase
          .from('seats')
          .update({ guest_id: null, assigned_at: null })
          .eq('id', currentSeat.id)
      }
    } else {
      // Create guest record first
      const { data: newGuest, error: newGuestError } = await supabase
        .from('guests')
        .insert({
          user_id: userData.user.id,
          name: 'Guest', // Placeholder, will be updated via profile
          place_card_name: '',
          dietary_requirement: 'None',
          alcohol_preference: 'non-alcoholic',
        })
        .select('id')
        .single()

      if (newGuestError) throw newGuestError
      guestId = newGuest.id
    }

    // Assign seat to guest (verify seat is still available via transaction)
    const { data: updatedSeat, error: updateError } = await supabase
      .from('seats')
      .update({
        guest_id: guestId,
        assigned_at: new Date().toISOString(),
      })
      .eq('id', seat_id)
      .is('guest_id', null) // Only update if still unassigned (atomic check)
      .select()

    if (updateError) {
      console.error('Update error:', updateError)
      return NextResponse.json(
        { error: 'Failed to assign seat' },
        { status: 500 }
      )
    }

    // Check if any rows were actually updated (0 means seat was taken)
    if (!updatedSeat || updatedSeat.length === 0) {
      // Double-check if seat is taken
      const { data: seatCheck } = await supabase
        .from('seats')
        .select('guest_id')
        .eq('id', seat_id)
        .single()

      if (seatCheck?.guest_id) {
        return NextResponse.json(
          { error: 'Seat was taken by another guest' },
          { status: 409 }
        )
      }

      return NextResponse.json(
        { error: 'Could not assign seat' },
        { status: 500 }
      )
    }

    const assignedSeat = updatedSeat[0]

    // Also update the guest record with the seat_id
    const { error: guestUpdateError } = await supabase
      .from('guests')
      .update({ seat_id: seat_id })
      .eq('id', guestId)

    if (guestUpdateError) {
      console.error('Guest update error:', guestUpdateError)
      // Rollback: remove guest from seat
      await supabase.from('seats').update({ guest_id: null }).eq('id', seat_id)
      return NextResponse.json(
        { error: 'Failed to update guest record' },
        { status: 500 }
      )
    }

    return NextResponse.json({
      seat: assignedSeat,
      guest_id: guestId,
    })
  } catch (error) {
    console.error('Error selecting seat:', error)
    return NextResponse.json(
      { error: 'Failed to select seat' },
      { status: 500 }
    )
  }
}

export async function DELETE(request: NextRequest) {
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

    // Get guest
    const { data: guest, error: guestError } = await supabase
      .from('guests')
      .select('id, seat_id, is_locked')
      .eq('user_id', userData.user.id)
      .single()

    if (guestError) {
      return NextResponse.json(
        { error: 'Guest not found' },
        { status: 404 }
      )
    }

    // Check if guest is locked
    if (guest.is_locked) {
      return NextResponse.json(
        { error: 'Your selections are locked and cannot be modified' },
        { status: 403 }
      )
    }

    // Remove guest from seat
    if (guest.seat_id) {
      const { error: updateError } = await supabase
        .from('seats')
        .update({ guest_id: null, assigned_at: null })
        .eq('id', guest.seat_id)

      if (updateError) throw updateError
    }

    // Clear seat_id from guest record
    const { error: guestUpdateError } = await supabase
      .from('guests')
      .update({ seat_id: null })
      .eq('id', guest.id)

    if (guestUpdateError) throw guestUpdateError

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Error unselecting seat:', error)
    return NextResponse.json(
      { error: 'Failed to unselect seat' },
      { status: 500 }
    )
  }
}
