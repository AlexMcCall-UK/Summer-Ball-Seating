import { createClient } from '@supabase/supabase-js'
import { NextRequest, NextResponse } from 'next/server'
import { checkRateLimit, getResetTime } from '@/lib/rateLimit'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!

export async function GET(request: NextRequest) {
  try {
    // Get the user from the Authorization header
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

    // Get current user
    const { data: userData, error: userError } = await supabase.auth.getUser()
    if (userError || !userData.user) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      )
    }

    // Light rate limit for GET requests
    if (!checkRateLimit(userData.user.id)) {
      const resetTime = getResetTime(userData.user.id)
      return NextResponse.json(
        { 
          error: 'Too many requests. Please try again later.',
          retryAfter: resetTime,
        },
        { 
          status: 429,
          headers: {
            'Retry-After': resetTime.toString(),
          },
        }
      )
    }

    // Get guest record
    const { data: guests, error: guestError } = await supabase
      .from('guests')
      .select(`
        id,
        name,
        place_card_name,
        dietary_requirement,
        dietary_other,
        alcohol_preference,
        seat_id,
        is_locked,
        created_at,
        updated_at
      `)
      .eq('user_id', userData.user.id)
      .single()

    if (guestError && guestError.code !== 'PGRST116') {
      throw guestError
    }

    if (!guests) {
      return NextResponse.json(null)
    }

    return NextResponse.json(guests)
  } catch (error) {
    console.error('Error fetching guest profile:', error)
    return NextResponse.json(
      { error: 'Failed to fetch guest profile' },
      { status: 500 }
    )
  }
}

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

    // Get current user
    const { data: userData, error: userError } = await supabase.auth.getUser()
    if (userError || !userData.user) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      )
    }

    // Check rate limit for profile updates
    if (!checkRateLimit(userData.user.id)) {
      const resetTime = getResetTime(userData.user.id)
      return NextResponse.json(
        { 
          error: 'Too many requests. Please try again later.',
          retryAfter: resetTime,
        },
        { 
          status: 429,
          headers: {
            'Retry-After': resetTime.toString(),
          },
        }
      )
    }

    const {
      name,
      place_card_name,
      dietary_requirement,
      dietary_other,
      alcohol_preference,
    } = await request.json()

    // Validate required fields
    if (!name || !place_card_name || !alcohol_preference) {
      return NextResponse.json(
        { error: 'Missing required fields' },
        { status: 400 }
      )
    }

    // Check if guest exists
    const { data: existingGuest } = await supabase
      .from('guests')
      .select('id, is_locked')
      .eq('user_id', userData.user.id)
      .single()

    // Check if guest is locked
    if (existingGuest && existingGuest.is_locked) {
      return NextResponse.json(
        { error: 'Your selections are locked and cannot be modified' },
        { status: 403 }
      )
    }

    let result

    // Clean dietary requirement - remove "None" if other options exist
    let cleanedDiary = dietary_requirement || 'None'
    if (cleanedDiary !== 'None') {
      const items = cleanedDiary.split(', ').filter((d: string) => d && d !== 'None')
      cleanedDiary = items.length > 0 ? items.join(', ') : 'None'
    }

    if (existingGuest) {
      // Update existing guest
      result = await supabase
        .from('guests')
        .update({
          name,
          place_card_name,
          dietary_requirement: cleanedDiary,
          dietary_other: dietary_other || null,
          alcohol_preference,
          updated_at: new Date().toISOString(),
        })
        .eq('user_id', userData.user.id)
        .select()
        .single()
    } else {
      // Create new guest
      result = await supabase
        .from('guests')
        .insert({
          user_id: userData.user.id,
          name,
          place_card_name,
          dietary_requirement: cleanedDiary,
          dietary_other: dietary_other || null,
          alcohol_preference,
        })
        .select()
        .single()
    }

    const { data, error } = result

    if (error) throw error

    return NextResponse.json(data)
  } catch (error) {
    console.error('Error updating guest profile:', error)
    return NextResponse.json(
      { error: 'Failed to update guest profile' },
      { status: 500 }
    )
  }
}
