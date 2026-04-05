import { createClient } from '@supabase/supabase-js'
import { NextRequest, NextResponse } from 'next/server'

export async function POST(request: NextRequest) {
  try {
    if (!process.env.SUPABASE_SERVICE_ROLE_KEY) {
      return NextResponse.json(
        { error: 'Admin API not configured. SUPABASE_SERVICE_ROLE_KEY is missing.' },
        { status: 500 }
      )
    }

    const supabaseAdmin = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY
    )

    const { invitations } = await request.json()

    if (!invitations || !Array.isArray(invitations)) {
      return NextResponse.json(
        { error: 'Invalid invitations data' },
        { status: 400 }
      )
    }

    let created = 0
    let skipped = 0
    let errors = []

    for (const invitation of invitations) {
      try {
        // Try to create the user
        const { data, error } = await supabaseAdmin.auth.admin.createUser({
          email: invitation.email,
          password: Math.random().toString(36).slice(-12), // Random password - not used with magic links
          email_confirm: false, // Don't auto-confirm - let them use magic link
          user_metadata: {
            name: invitation.name, // Store the guest name
          },
        })

        if (error) {
          // Check if user already exists
          if (error.message && error.message.includes('already exists')) {
            skipped++
          } else {
            errors.push(`${invitation.email}: ${error.message}`)
          }
        } else if (data.user) {
          created++
        }
      } catch (err) {
        console.error(`Error creating user for ${invitation.email}:`, err)
        errors.push(`${invitation.email}: ${err instanceof Error ? err.message : 'Unknown error'}`)
      }
    }

    return NextResponse.json({
      success: true,
      created,
      skipped,
      errors: errors.length > 0 ? errors : undefined,
    })
  } catch (error) {
    console.error('Error creating auth users:', error)
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    )
  }
}
