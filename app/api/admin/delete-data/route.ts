import { createClient } from '@supabase/supabase-js'
import { NextRequest, NextResponse } from 'next/server'

export async function POST(request: NextRequest) {
  try {
    if (!process.env.SUPABASE_SERVICE_ROLE_KEY) {
      return NextResponse.json(
        { error: 'Admin API not configured' },
        { status: 500 }
      )
    }

    // Verify user is authenticated and has token
    const authHeader = request.headers.get('Authorization')
    if (!authHeader?.startsWith('Bearer ')) {
      return NextResponse.json(
        { error: 'Missing authorization header' },
        { status: 401 }
      )
    }

    const token = authHeader.substring(7)
    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
      {
        global: {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        },
      }
    )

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

    // Use admin API to perform deletions
    const supabaseAdmin = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY
    )

    const { action } = await request.json()

    if (action === 'delete-invitations') {
      const { error } = await supabaseAdmin
        .from('invitations')
        .delete()
        .gte('created_at', '1900-01-01')

      if (error) throw error

      return NextResponse.json({
        success: true,
        message: 'All invitations deleted successfully',
      })
    } else if (action === 'delete-guests') {
      const { error } = await supabaseAdmin
        .from('guests')
        .delete()
        .gte('created_at', '1900-01-01')

      if (error) throw error

      return NextResponse.json({
        success: true,
        message: 'All guests deleted successfully',
      })
    } else if (action === 'delete-users') {
      // List all users and delete them (except the current admin)
      const { data: { users }, error: listError } = await supabaseAdmin.auth.admin.listUsers()

      if (listError) throw listError

      let deletedCount = 0
      let errors = []

      for (const user of users) {
        // Don't delete the current admin
        if (user.id === userData.user.id) continue

        const { error: deleteError } = await supabaseAdmin.auth.admin.deleteUser(user.id)
        if (deleteError) {
          errors.push(`Failed to delete ${user.email}: ${deleteError.message}`)
        } else {
          deletedCount++
        }
      }

      if (errors.length > 0) {
        console.error('Delete user errors:', errors)
      }

      return NextResponse.json({
        success: true,
        message: `Deleted ${deletedCount} user(s)`,
        deletedCount,
        errors: errors.length > 0 ? errors : undefined,
      })
    } else {
      return NextResponse.json(
        { error: 'Invalid action' },
        { status: 400 }
      )
    }
  } catch (error) {
    console.error('Error performing deletion:', error)
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    )
  }
}
