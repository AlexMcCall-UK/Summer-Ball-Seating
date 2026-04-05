import { createClient } from '@supabase/supabase-js'
import { NextRequest, NextResponse } from 'next/server'

export async function GET(request: NextRequest) {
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

    // Get all users and filter for admins
    const { data: { users }, error } = await supabaseAdmin.auth.admin.listUsers()

    if (error) throw error

    const admins = users
      .filter((u) => u.user_metadata?.is_admin === true)
      .map((u) => ({
        id: u.id,
        email: u.email,
        created_at: u.created_at,
      }))

    return NextResponse.json({
      success: true,
      admins,
    })
  } catch (error) {
    console.error('Error fetching admins:', error)
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    )
  }
}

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
    const { action, email } = await request.json()

    if (!email) {
      return NextResponse.json(
        { error: 'Email is required' },
        { status: 400 }
      )
    }

    if (action === 'make-admin') {
      // Get the user
      const { data: { users }, error: fetchError } = await supabaseAdmin.auth.admin.listUsers()
      
      if (fetchError) throw fetchError

      const user = users.find((u) => u.email === email)
      if (!user) {
        return NextResponse.json(
          { error: 'User not found' },
          { status: 404 }
        )
      }

      // Update user metadata to set is_admin = true
      const { data, error } = await supabaseAdmin.auth.admin.updateUserById(user.id, {
        user_metadata: {
          ...user.user_metadata,
          is_admin: true,
        },
      })

      if (error) throw error

      return NextResponse.json({
        success: true,
        message: `${email} is now an admin`,
        user: data.user,
      })
    }

    if (action === 'remove-admin') {
      // Get the user
      const { data: { users }, error: fetchError } = await supabaseAdmin.auth.admin.listUsers()
      
      if (fetchError) throw fetchError

      const user = users.find((u) => u.email === email)
      if (!user) {
        return NextResponse.json(
          { error: 'User not found' },
          { status: 404 }
        )
      }

      // Update user metadata to set is_admin = false
      const { data, error } = await supabaseAdmin.auth.admin.updateUserById(user.id, {
        user_metadata: {
          ...user.user_metadata,
          is_admin: false,
        },
      })

      if (error) throw error

      return NextResponse.json({
        success: true,
        message: `${email} is no longer an admin`,
        user: data.user,
      })
    }

    return NextResponse.json(
      { error: 'Invalid action' },
      { status: 400 }
    )
  } catch (error) {
    console.error('Error managing admins:', error)
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    )
  }
}

export async function GET() {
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

    // List all admins
    const { data: { users }, error } = await supabaseAdmin.auth.admin.listUsers()

    if (error) throw error

    const admins = users.filter((u) => {
      // Check for is_admin flag in user_metadata
      const isAdmin = (u.user_metadata as any)?.is_admin === true
      return isAdmin
    })

    return NextResponse.json({
      admins: admins.map((u) => ({
        id: u.id,
        email: u.email,
        created_at: u.created_at,
      })),
      total: admins.length,
    })
  } catch (error) {
    console.error('Error fetching admins:', error)
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    )
  }
}
