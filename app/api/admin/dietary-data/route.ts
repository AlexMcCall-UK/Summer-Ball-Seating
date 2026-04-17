import { createClient } from '@supabase/supabase-js'
import { NextRequest, NextResponse } from 'next/server'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY

if (!supabaseUrl || !supabaseServiceKey) {
  throw new Error('Missing Supabase environment variables')
}

const supabase = createClient(supabaseUrl, supabaseServiceKey)

interface GuestWithSeatInfo {
  id: string
  name: string
  place_card_name: string
  dietary_requirement: string
  dietary_other: string | null
  seat_number: number
  table_number: number
  user_id: string
}

interface DietaryCount {
  vegan: number
  vegetarian: number
  halal: number
  kosher: number
  glutenFree: number
  lactoseIntolerant: number
}

interface SpecialCase {
  name: string
  tableNumber: number
  seatNumber: number
  dietary_requirement: string
  dietary_other: string | null
  hasMultipleDietary: boolean
}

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

export async function GET(request: NextRequest) {
  try {
    // Verify authorization token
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
    const { data: user, error: userError } = await supabase.auth.admin.getUserById(decoded.sub)

    if (userError || !user?.user) {
      return NextResponse.json({ error: 'User not found' }, { status: 401 })
    }

    if (user.user.user_metadata?.is_admin !== true) {
      return NextResponse.json({ error: 'Admin access required' }, { status: 403 })
    }

    // Fetch all guests with seat information
    // Join with seats table directly to avoid ambiguous relationship
    // Use explicit relationship name: fk_seats_guest_id (seats.guest_id -> guests.id)
    const { data: seatData, error: seatError } = await supabase
      .from('seats')
      .select(
        `
        id,
        seat_number,
        table_id,
        guest_id,
        tables(table_number),
        guests!fk_seats_guest_id(
          id,
          name,
          place_card_name,
          dietary_requirement,
          dietary_other,
          user_id
        )
      `
      )
      .not('guest_id', 'is', null)

    if (seatError) {
      console.error('Error fetching guest data:', seatError)
      return NextResponse.json(
        { error: 'Failed to fetch guest data' },
        { status: 500 }
      )
    }

    // Transform data
    const guestsWithSeats: GuestWithSeatInfo[] = (seatData || [])
      .filter((seat: any) => seat.guests)
      .map((seat: any) => {
        // guests is an object, not array (many-to-one relationship)
        const guest = Array.isArray(seat.guests) ? seat.guests[0] : seat.guests
        return {
          id: guest.id,
          name: guest.name,
          place_card_name: guest.place_card_name,
          dietary_requirement: guest.dietary_requirement,
          dietary_other: guest.dietary_other,
          seat_number: seat.seat_number,
          table_number: seat.tables.table_number,
          user_id: guest.user_id,
        }
      })

    // Count dietary requirements
    const dietaryCount: DietaryCount = {
      vegan: 0,
      vegetarian: 0,
      halal: 0,
      kosher: 0,
      glutenFree: 0,
      lactoseIntolerant: 0,
    }

    // Find special cases (multiple dietary requirements or 'other' notes)
    const specialCases: SpecialCase[] = []

    guestsWithSeats.forEach((guest) => {
      const dietary = guest.dietary_requirement || ''
      const requirements = dietary
        .split(', ')
        .map((d) => d.trim().toLowerCase())
        .filter((d) => d && d !== 'none')

      // Check if multiple dietary requirements
      const hasMultipleDietary = requirements.length > 1
      const hasOtherNote = guest.dietary_other && guest.dietary_other.trim() !== ''

      // Count individual items
      requirements.forEach((req) => {
        if (req.includes('vegan')) dietaryCount.vegan++
        if (req.includes('vegetarian') && !req.includes('vegan'))
          dietaryCount.vegetarian++
        if (req.includes('halal')) dietaryCount.halal++
        if (req.includes('kosher')) dietaryCount.kosher++
        if (req.includes('gluten')) dietaryCount.glutenFree++
        if (req.includes('lactose')) dietaryCount.lactoseIntolerant++
      })

      // Add to special cases
      if (hasMultipleDietary || hasOtherNote) {
        specialCases.push({
          name: guest.name,
          tableNumber: guest.table_number,
          seatNumber: guest.seat_number,
          dietary_requirement: guest.dietary_requirement,
          dietary_other: guest.dietary_other,
          hasMultipleDietary,
        })
      }
    })

    // Build sorted list by dietary type
    const dietaryList = guestsWithSeats.map((guest) => {
      const dietary = guest.dietary_requirement || ''
      const requirements = dietary
        .split(', ')
        .map((d) => d.trim())
        .filter((d) => d && d !== 'none')

      return {
        name: guest.name,
        tableNumber: guest.table_number,
        seatNumber: guest.seat_number,
        dietary_requirement: requirements,
        dietary_other: guest.dietary_other,
        primaryDietary: requirements[0] || 'None',
      }
    })

    // Sort by dietary type, then table number, then seat number
    const sortedByDietary = dietaryList.sort((a, b) => {
      const dietaryOrder: Record<string, number> = {
        vegan: 1,
        vegetarian: 2,
        halal: 3,
        kosher: 4,
        'gluten free': 5,
        'lactose intolerant': 6,
        none: 7,
      }
      const aOrder =
        dietaryOrder[a.primaryDietary.toLowerCase()] || 999
      const bOrder =
        dietaryOrder[b.primaryDietary.toLowerCase()] || 999
      
      if (aOrder !== bOrder) {
        return aOrder - bOrder
      }
      
      if (a.tableNumber !== b.tableNumber) {
        return a.tableNumber - b.tableNumber
      }
      
      return a.seatNumber - b.seatNumber
    })

    return NextResponse.json({
      summary: {
        totalGuests: guestsWithSeats.length,
        dietaryCount,
      },
      specialCases: specialCases.sort((a, b) => {
        if (a.tableNumber !== b.tableNumber) {
          return a.tableNumber - b.tableNumber
        }
        return a.seatNumber - b.seatNumber
      }),
      dietaryList: sortedByDietary,
    })
  } catch (err) {
    console.error('Error in dietary data endpoint:', err)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}
