import { createClient } from '@supabase/supabase-js'
import { NextRequest, NextResponse } from 'next/server'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!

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

    // Verify user is admin
    const { data: userData, error: userError } = await supabase.auth.getUser()
    if (userError || !userData.user) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      )
    }

    const isAdmin = userData.user.user_metadata?.is_admin === true
    if (!isAdmin) {
      return NextResponse.json(
        { error: 'Admin access required' },
        { status: 403 }
      )
    }

    const body = await request.json()
    const { guestId, fromSeatId, toSeatId } = body

    if (!guestId || !fromSeatId || !toSeatId) {
      return NextResponse.json(
        { error: 'Missing required fields' },
        { status: 400 }
      )
    }

    // Start a transaction-like operation
    // 1. Verify from seat has this guest
    const { data: fromSeat, error: fromSeatError } = await supabase
      .from('seats')
      .select('guest_id')
      .eq('id', fromSeatId)
      .single()

    if (fromSeatError || !fromSeat) {
      return NextResponse.json(
        { error: 'Source seat not found' },
        { status: 404 }
      )
    }

    if (fromSeat.guest_id !== guestId) {
      return NextResponse.json(
        { error: 'Guest is not seated at source seat' },
        { status: 400 }
      )
    }

    // 2. Verify target seat is empty
    const { data: toSeat, error: toSeatError } = await supabase
      .from('seats')
      .select('guest_id')
      .eq('id', toSeatId)
      .single()

    if (toSeatError || !toSeat) {
      return NextResponse.json(
        { error: 'Target seat not found' },
        { status: 404 }
      )
    }

    if (toSeat.guest_id !== null) {
      return NextResponse.json(
        { error: 'Target seat is already occupied' },
        { status: 400 }
      )
    }

    // 3. Unassign from old seat
    const { error: unassignError } = await supabase
      .from('seats')
      .update({ guest_id: null, assigned_at: null })
      .eq('id', fromSeatId)

    if (unassignError) {
      return NextResponse.json(
        { error: 'Failed to unassign from source seat' },
        { status: 500 }
      )
    }

    // 4. Assign to new seat
    const { error: assignError } = await supabase
      .from('seats')
      .update({ guest_id: guestId, assigned_at: new Date().toISOString() })
      .eq('id', toSeatId)

    if (assignError) {
      // Rollback: re-assign to original seat
      await supabase
        .from('seats')
        .update({ guest_id: guestId, assigned_at: new Date().toISOString() })
        .eq('id', fromSeatId)

      return NextResponse.json(
        { error: 'Failed to assign to target seat' },
        { status: 500 }
      )
    }

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Error moving guest:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}
