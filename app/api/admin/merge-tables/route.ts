import { createClient } from '@supabase/supabase-js'
import { NextRequest, NextResponse } from 'next/server'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!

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

    const body = await request.json()
    const { sourceTableId, targetTableId } = body

    if (!sourceTableId || !targetTableId) {
      return NextResponse.json(
        { error: 'Missing required fields' },
        { status: 400 }
      )
    }

    if (sourceTableId === targetTableId) {
      return NextResponse.json(
        { error: 'Source and target tables must be different' },
        { status: 400 }
      )
    }

    // Get all seats for both tables
    const { data: sourceSeats, error: sourceSeatsError } = await supabase
      .from('seats')
      .select('id, guest_id')
      .eq('table_id', sourceTableId)
      .order('seat_number', { ascending: true })

    if (sourceSeatsError) {
      return NextResponse.json(
        { error: 'Failed to fetch source table seats' },
        { status: 500 }
      )
    }

    const { data: targetSeats, error: targetSeatsError } = await supabase
      .from('seats')
      .select('id, guest_id')
      .eq('table_id', targetTableId)
      .order('seat_number', { ascending: true })

    if (targetSeatsError) {
      return NextResponse.json(
        { error: 'Failed to fetch target table seats' },
        { status: 500 }
      )
    }

    // Count occupied seats in source and available seats in target
    const occupiedSourceSeats = sourceSeats.filter(s => s.guest_id !== null)
    const availableTargetSeats = targetSeats.filter(s => s.guest_id === null)

    if (occupiedSourceSeats.length > availableTargetSeats.length) {
      return NextResponse.json(
        {
          error: `Target table does not have enough available seats. Source has ${occupiedSourceSeats.length} guests, target has ${availableTargetSeats.length} available seats.`,
        },
        { status: 400 }
      )
    }

    // Helper function to find contiguous groups considering circular seating
    function findContiguousGroups(seats: any[]): any[][] {
      if (seats.length === 0) return []
      
      const groups: any[][] = []
      let currentGroup: any[] = [seats[0]]
      
      for (let i = 1; i < seats.length; i++) {
        const prevSeatNum = seats[i - 1].seat_number
        const currSeatNum = seats[i].seat_number
        
        // Check if adjacent (including wrap-around from seat 10 to 1)
        if (currSeatNum === prevSeatNum + 1 || (prevSeatNum === 10 && currSeatNum === 1)) {
          currentGroup.push(seats[i])
        } else {
          groups.push(currentGroup)
          currentGroup = [seats[i]]
        }
      }
      
      // Handle wrap-around: if last group ends at 10 and first seat is 1, merge them
      if (groups.length > 0 && currentGroup.length > 0) {
        const firstSeatOfLastGroup = groups[0]![0]!.seat_number
        const lastSeatOfCurrentGroup = currentGroup[currentGroup.length - 1]!.seat_number
        
        if (lastSeatOfCurrentGroup === 10 && firstSeatOfLastGroup === 1) {
          // Merge wrap-around groups
          groups[0] = [...currentGroup, ...groups[0]!]
          return groups.slice(1)
        }
      }
      
      groups.push(currentGroup)
      return groups
    }

    // Helper function to find contiguous empty space in target
    function findContiguousEmptySpace(seats: any[], size: number): any[] | null {
      if (seats.length < size) return null
      
      // Look for contiguous empty sections
      for (let i = 0; i < seats.length; i++) {
        let space: any[] = []
        for (let j = i; j < seats.length && space.length < size; j++) {
          if (seats[j].guest_id === null) {
            space.push(seats[j])
          } else if (space.length > 0) {
            break
          }
        }
        
        if (space.length === size) {
          return space
        }
      }
      
      return null
    }

    // Identify neighbor groups in source table
    const neighborGroups = findContiguousGroups(occupiedSourceSeats)
    
    // Mapping of source seats to target seats
    const seatMapping: { [key: string]: string } = {}
    let movedCount = 0
    
    // Try to place each group as a contiguous block in target
    let remainingTargetSeats = [...targetSeats]
    
    for (const group of neighborGroups) {
      // Try to find contiguous space for this group
      const space = findContiguousEmptySpace(remainingTargetSeats, group.length)
      
      if (space) {
        // Map group seats to target space
        for (let i = 0; i < group.length; i++) {
          seatMapping[group[i].id] = space[i].id
        }
        
        // Remove used seats from remaining
        remainingTargetSeats = remainingTargetSeats.filter(
          s => !space.some(sp => sp.id === s.id)
        )
      } else {
        // Fallback: place sequentially
        for (const seat of group) {
          const availableSeat = remainingTargetSeats.find(s => s.guest_id === null)
          if (availableSeat) {
            seatMapping[seat.id] = availableSeat.id
            remainingTargetSeats = remainingTargetSeats.filter(s => s.id !== availableSeat.id)
          }
        }
      }
    }
    
    // Execute the moves
    for (const [sourceSeatId, targetSeatId] of Object.entries(seatMapping)) {
      const sourceSeat = occupiedSourceSeats.find(s => s.id === sourceSeatId)
      if (!sourceSeat) continue
      
      // Unassign from source
      const { error: unassignError } = await supabase
        .from('seats')
        .update({ guest_id: null, assigned_at: null })
        .eq('id', sourceSeatId)

      if (unassignError) {
        console.error(`Failed to unassign seat ${sourceSeatId}:`, unassignError)
        continue
      }

      // Assign to target
      const { error: assignError } = await supabase
        .from('seats')
        .update({ guest_id: sourceSeat.guest_id, assigned_at: new Date().toISOString() })
        .eq('id', targetSeatId)

      if (assignError) {
        // Try to rollback the unassign
        await supabase
          .from('seats')
          .update({ guest_id: sourceSeat.guest_id, assigned_at: new Date().toISOString() })
          .eq('id', sourceSeatId)

        console.error(`Failed to assign seat ${targetSeatId}:`, assignError)
        continue
      }

      movedCount++
    }

    if (movedCount === 0) {
      return NextResponse.json(
        { error: 'Failed to move any guests' },
        { status: 500 }
      )
    }

    return NextResponse.json({ success: true, movedCount })
  } catch (error) {
    console.error('Error merging tables:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}
