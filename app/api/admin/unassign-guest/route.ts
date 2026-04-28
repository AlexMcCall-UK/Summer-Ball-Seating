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
    const { guestId } = body

    if (!guestId) {
      return NextResponse.json(
        { error: 'Missing guestId' },
        { status: 400 }
      )
    }

    // Find the guest's current seat
    const { data: seat, error: seatError } = await supabase
      .from('seats')
      .select('id, guest_id')
      .eq('guest_id', guestId)
      .single()

    if (seatError || !seat) {
      // Guest not seated, nothing to do
      return NextResponse.json(
        { error: 'Guest is not seated' },
        { status: 404 }
      )
    }

    // Unassign the guest
    const { error: updateError } = await supabase
      .from('seats')
      .update({ guest_id: null, assigned_at: null })
      .eq('id', seat.id)

    if (updateError) {
      return NextResponse.json(
        { error: 'Failed to unassign guest' },
        { status: 500 }
      )
    }

    // Also update the guest's seat_id to null
    const { error: guestError } = await supabase
      .from('guests')
      .update({ seat_id: null })
      .eq('id', guestId)

    if (guestError) {
      console.error('Error updating guest seat_id:', guestError)
      // Not critical, continue
    }

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Error unassigning guest:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}
