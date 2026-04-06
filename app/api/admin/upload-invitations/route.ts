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
    
    // Decode the payload (second part)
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

    // Verify user is admin by querying auth.users table
    const { data: user, error: userError } = await supabaseAdmin.auth.admin.getUserById(decoded.sub)

    if (userError || !user?.user) {
      return NextResponse.json({ error: 'User not found' }, { status: 401 })
    }

    if (user.user.user_metadata?.is_admin !== true) {
      return NextResponse.json({ error: 'Admin access required' }, { status: 403 })
    }

    // Parse request
    const { invitations } = await request.json()

    if (!invitations || !Array.isArray(invitations)) {
      return NextResponse.json(
        { error: 'Invalid invitations data' },
        { status: 400 }
      )
    }

    // Insert invitations using admin service role (bypasses RLS)
    let insertedCount = 0
    let skippedCount = 0
    let errorCount = 0
    const errors: string[] = []

    for (const invitation of invitations) {
      const { error: insertError } = await supabaseAdmin
        .from('invitations')
        .insert({
          order_id: invitation.order_id,
          email: invitation.email,
          student_id: invitation.student_id || null,
          student_name: invitation.student_name,
          quantity: invitation.quantity || null,
          purchase_date: invitation.purchase_date || null,
        })

      if (insertError) {
        console.error(`Insert error for ${invitation.email}:`, insertError)
        if (insertError.code === '23505') {
          // Unique violation - skip duplicate
          skippedCount++
        } else {
          errorCount++
          errors.push(`${invitation.email}: ${insertError.message}`)
        }
      } else {
        insertedCount++
      }
    }

    return NextResponse.json({
      success: true,
      insertedCount,
      skippedCount,
      errorCount,
      errors: errors.slice(0, 5), // Return first 5 errors
    })
  } catch (error) {
    console.error('Error uploading invitations:', error)
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to upload invitations' },
      { status: 500 }
    )
  }
}
