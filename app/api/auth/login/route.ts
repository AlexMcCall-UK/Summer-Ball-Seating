import { createClient } from '@supabase/supabase-js'
import { NextRequest, NextResponse } from 'next/server'
import crypto from 'crypto'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseServiceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY!

if (!supabaseUrl || !supabaseServiceRoleKey) {
  throw new Error('Missing Supabase environment variables')
}

// Admin client for server-side operations
const supabaseAdmin = createClient(supabaseUrl, supabaseServiceRoleKey, {
  auth: {
    autoRefreshToken: false,
    persistSession: false,
  },
})

// Regular client for public operations
const supabasePublic = createClient(supabaseUrl, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!)

export async function POST(request: NextRequest) {
  try {
    const { email, order_id } = await request.json()

    if (!email || !order_id) {
      return NextResponse.json(
        { error: 'Email and order ID are required' },
        { status: 400 }
      )
    }

    // Verify the invitation exists with matching email and order_id (case-insensitive for both)
    const { data: invitation, error: invitationError } = await supabasePublic
      .from('invitations')
      .select('*')
      .ilike('email', email)
      .ilike('order_id', order_id)
      .single()

    if (invitationError || !invitation) {
      console.error('Invitation lookup error:', invitationError)
      return NextResponse.json(
        { error: 'Invalid email or order ID' },
        { status: 401 }
      )
    }

    // Check if user already exists (use large page size to handle 350+ users)
    const { data: existingUser, error: listError } = await supabaseAdmin.auth.admin.listUsers({
      perPage: 1000,
    })

    if (listError) {
      console.error('List users error:', listError)
      return NextResponse.json(
        { error: 'Authentication service error' },
        { status: 500 }
      )
    }

    let userId: string
    let isNewUser = false
    let tempPassword = crypto.randomBytes(16).toString('hex')

    // Case-insensitive email search
    const existingAuthUser = existingUser.users.find((u) => u.email?.toLowerCase() === email.toLowerCase())

    if (existingAuthUser) {
      userId = existingAuthUser.id
      // Update existing user's password to this temporary one
      const { error: updateError } = await supabaseAdmin.auth.admin.updateUserById(userId, {
        password: tempPassword,
      })

      if (updateError) {
        console.error('Password update error:', updateError)
        return NextResponse.json(
          { error: 'Failed to prepare login' },
          { status: 500 }
        )
      }
    } else {
      // Create new user with this temporary password
      const { data: newUser, error: createError } = await supabaseAdmin.auth.admin.createUser({
        email,
        password: tempPassword,
        email_confirm: true,
        user_metadata: {
          student_name: invitation.student_name,
          student_id: invitation.student_id,
          order_id: invitation.order_id,
        },
      })

      // Handle race condition: if email already exists, treat as existing user
      if (createError?.code === 'email_exists' || createError?.status === 422) {
        console.log(`Email exists error detected for ${email}, attempting to find user...`)
        console.log('Create error details:', JSON.stringify(createError))
        
        // Retry finding the user with exponential backoff (database replication delay)
        let foundUser = null
        const maxRetries = 4
        let lastError = null

        for (let attempt = 0; attempt < maxRetries; attempt++) {
          if (attempt > 0) {
            // Wait before retry: 0ms, 100ms, 200ms, 400ms
            await new Promise((resolve) => setTimeout(resolve, 100 * Math.pow(2, attempt - 1)))
          }

          const { data: allUsers, error: listError } = await supabaseAdmin.auth.admin.listUsers({
            perPage: 1000,
          })
          
          if (listError) {
            console.error(`Attempt ${attempt + 1}: Failed to list users:`, listError)
            lastError = listError
            continue
          }

          if (!allUsers.users) {
            console.error(`Attempt ${attempt + 1}: No users data returned`)
            continue
          }

          // Case-insensitive search since emails might be normalized differently
          foundUser = allUsers.users.find((u) => u.email?.toLowerCase() === email.toLowerCase())
          if (foundUser) {
            console.log(`✓ Found user on attempt ${attempt + 1}: ${foundUser.email}`)
            break
          }
          
          console.log(`Attempt ${attempt + 1}: User not found yet (${allUsers.users.length} users searched for ${email})`)
        }

        if (!foundUser) {
          console.error(`Failed to find user after ${maxRetries} retries for email: ${email}`, lastError)
          // Instead of hard failing, try one more thing: maybe the user creation succeeded but is just delayed
          // Return a friendlier error
          return NextResponse.json(
            { error: 'Service temporarily unavailable - please try again in a moment' },
            { status: 503 }
          )
        }

        userId = foundUser.id

        // Update their password for this session
        const { error: updateError } = await supabaseAdmin.auth.admin.updateUserById(userId, {
          password: tempPassword,
        })

        if (updateError) {
          console.error('Password update error:', updateError)
          return NextResponse.json(
            { error: 'Failed to prepare login' },
            { status: 500 }
          )
        }
      } else if (createError || !newUser.user) {
        console.error('User creation error:', createError)
        return NextResponse.json(
          { error: 'Failed to create user' },
          { status: 500 }
        )
      } else {
        userId = newUser.user.id
        isNewUser = true
      }
    }

    // Sign in with the temporary password
    const { data: session, error: signInError } = await supabaseAdmin.auth.signInWithPassword({
      email,
      password: tempPassword,
    })

    if (signInError || !session?.session) {
      console.error('Sign in error:', signInError)
      return NextResponse.json(
        { error: 'Failed to create session' },
        { status: 500 }
      )
    }

    const accessToken = session.session.access_token
    const refreshToken = session.session.refresh_token

    if (!accessToken || !refreshToken) {
      console.error('Token extraction failed')
      return NextResponse.json(
        { error: 'Failed to create session' },
        { status: 500 }
      )
    }

    // Return session tokens
    return NextResponse.json({
      success: true,
      session: {
        access_token: accessToken,
        refresh_token: refreshToken,
        expires_in: 3600,
        expires_at: Math.floor(Date.now() / 1000) + 3600,
      },
      isNewUser,
      user: {
        id: userId,
        email,
        student_name: invitation.student_name,
        student_id: invitation.student_id,
      },
    })
  } catch (error) {
    console.error('Login error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}
