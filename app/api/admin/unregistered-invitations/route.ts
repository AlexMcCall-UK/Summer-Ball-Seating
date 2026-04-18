import { createClient } from '@supabase/supabase-js'
import { NextRequest, NextResponse } from 'next/server'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
const supabaseServiceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY

if (!supabaseUrl || !supabaseServiceRoleKey) {
  throw new Error('Missing Supabase environment variables')
}

const supabaseAdmin = createClient(supabaseUrl, supabaseServiceRoleKey)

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

export async function GET(request: NextRequest) {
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

    // Call the RPC function to get unregistered invitations
    const { data, error } = await supabaseAdmin
      .rpc('get_unregistered_invitations')

    if (error) {
      console.error('Error calling RPC function:', error)
      return NextResponse.json(
        { error: 'Failed to fetch unregistered invitations' },
        { status: 500 }
      )
    }

    const unregisteredInvitations = data || []

    // Calculate breakdown stats
    const { data: authData, error: authError } = await supabaseAdmin.auth.admin.listUsers()
    const { data: guestData, error: guestError } = await supabaseAdmin
      .from('guests')
      .select('user_id')

    let neverSignedUp = 0
    let signedUpNoGuest = 0

    if (!authError && !guestError) {
      const validAuthUserIds = new Set(authData?.users.map(u => u.id) || [])
      const userIdsWithGuests = new Set(
        guestData
          ?.filter(g => g.user_id && validAuthUserIds.has(g.user_id))
          .map(g => g.user_id) || []
      )
      const authEmails = new Set(authData?.users.map(u => u.email?.toLowerCase()) || [])
      const authEmailsNoGuests = new Set(
        authData?.users
          .filter(u => u.email && !userIdsWithGuests.has(u.id))
          .map(u => u.email?.toLowerCase()) || []
      )

      signedUpNoGuest = unregisteredInvitations.filter((inv: any) => {
        return authEmailsNoGuests.has(inv.email.toLowerCase())
      }).length

      neverSignedUp = unregisteredInvitations.filter((inv: any) => {
        return !authEmails.has(inv.email.toLowerCase())
      }).length
    }

    console.log(`Unregistered invitations from RPC: ${unregisteredInvitations.length}`)
    console.log(`Breakdown - Never signed up: ${neverSignedUp}, Signed up no guest: ${signedUpNoGuest}`)

    // Add category to each invitation
    const invitationsWithCategory = unregisteredInvitations.map((inv: any) => {
      let category = 'Unknown'
      
      if (!authError && !guestError) {
        const authEmails = new Set(authData?.users.map(u => u.email?.toLowerCase()) || [])
        const validAuthUserIds = new Set(authData?.users.map(u => u.id) || [])
        const userIdsWithGuests = new Set(
          guestData
            ?.filter(g => g.user_id && validAuthUserIds.has(g.user_id))
            .map(g => g.user_id) || []
        )
        const authEmailsNoGuests = new Set(
          authData?.users
            .filter(u => u.email && !userIdsWithGuests.has(u.id))
            .map(u => u.email?.toLowerCase()) || []
        )
        
        if (!authEmails.has(inv.email.toLowerCase())) {
          category = 'Signed Up, No Details'
        } else if (authEmailsNoGuests.has(inv.email.toLowerCase())) {
          category = 'Never Signed Up'
        }
      }
      
      return {
        ...inv,
        category
      }
    })

    return NextResponse.json({
      count: unregisteredInvitations.length,
      neverSignedUp: signedUpNoGuest,
      signedUpNoGuest: neverSignedUp,
      invitations: invitationsWithCategory,
    })
  } catch (error) {
    console.error('Error in unregistered-invitations endpoint:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}
