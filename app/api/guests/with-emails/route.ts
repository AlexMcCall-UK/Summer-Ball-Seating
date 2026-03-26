import { createClient } from '@supabase/supabase-js'
import { NextResponse } from 'next/server'

export async function GET() {
  try {
    if (!process.env.SUPABASE_SERVICE_ROLE_KEY) {
      return NextResponse.json(
        { error: 'Admin API not configured' },
        { status: 500 }
      )
    }

    const supabaseAdmin = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY
    )

    // Fetch all guests
    const { data: guests, error: guestError } = await supabaseAdmin
      .from('guests')
      .select('*')
      .order('created_at', { ascending: false })

    if (guestError) throw guestError

    // Get all auth users to map emails
    const { data: { users }, error: usersError } = await supabaseAdmin.auth.admin.listUsers()

    if (usersError) throw usersError

    // Create a map of user_id -> email
    const userEmailMap = new Map(users.map((u) => [u.id, u.email]))

    // Combine guests with their emails
    const guestsWithEmails = (guests || []).map((guest) => ({
      ...guest,
      email: userEmailMap.get(guest.user_id) || '',
    }))

    return NextResponse.json({
      guests: guestsWithEmails,
    })
  } catch (error) {
    console.error('Error fetching guests with emails:', error)
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    )
  }
}
