import { createClient } from '@supabase/supabase-js'
import { NextRequest, NextResponse } from 'next/server'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY

if (!supabaseUrl || !supabaseServiceKey) {
  throw new Error('Missing Supabase environment variables')
}

const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey)

function decodeJWT(token: string): any {
  try {
    const parts = token.split('.')
    if (parts.length !== 3 || !parts[1]) return null
    
    const payload = parts[1]
    const decoded = Buffer.from(payload, 'base64').toString('utf8')
    return JSON.parse(decoded)
  } catch (error) {
    return null
  }
}

export async function POST(request: NextRequest) {
  try {
    // Verify authorization token exists
    const authHeader = request.headers.get('Authorization')
    if (!authHeader) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const token = authHeader.replace('Bearer ', '')
    const decoded = decodeJWT(token)
    
    if (!decoded || !decoded.sub) {
      return NextResponse.json({ error: 'Invalid token' }, { status: 401 })
    }

    // Verify user is admin
    const { data: user, error: userError } = await supabaseAdmin.auth.admin.getUserById(decoded.sub)

    if (userError || !user?.user) {
      return NextResponse.json({ error: 'User not found' }, { status: 401 })
    }

    if (user.user.user_metadata?.is_admin !== true) {
      return NextResponse.json({ error: 'Admin access required' }, { status: 403 })
    }

    // Parse request
    const { table_id, is_reserved } = await request.json()

    if (!table_id || typeof is_reserved !== 'boolean') {
      return NextResponse.json(
        { error: 'table_id and is_reserved are required' },
        { status: 400 }
      )
    }

    // Update table reservation status
    const { data, error } = await supabaseAdmin
      .from('tables')
      .update({ is_reserved })
      .eq('id', table_id)
      .select()

    if (error) {
      console.error('Error updating table reservation:', error)
      return NextResponse.json(
        { error: error.message },
        { status: 500 }
      )
    }

    if (!data || data.length === 0) {
      return NextResponse.json(
        { error: 'Table not found' },
        { status: 404 }
      )
    }

    return NextResponse.json({
      success: true,
      table: data[0],
      message: `Table ${data[0].table_number} ${is_reserved ? 'reserved' : 'unreserved'}`,
    })
  } catch (error) {
    console.error('Error managing table reservation:', error)
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to manage table reservation' },
      { status: 500 }
    )
  }
}
