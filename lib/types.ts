// Supabase Database Types

export interface Tables {
  id: string
  table_number: number
  max_seats: number
  created_at: string
}

export interface Seats {
  id: string
  table_id: string
  seat_number: number
  guest_id: string | null
  assigned_at: string | null
  created_at: string
  updated_at: string
}

export interface Guests {
  id: string
  user_id: string
  name: string
  place_card_name: string
  dietary_requirement: string
  dietary_other: string | null
  alcohol_preference: 'alcoholic' | 'non-alcoholic'
  seat_id: string | null
  is_locked: boolean
  created_at: string
  updated_at: string
}

export interface Invitations {
  id: string
  order_id: string
  email: string
  student_id: string | null
  student_name: string
  quantity: number | null
  purchase_date: string | null
  created_at: string
  updated_at: string
}

export interface User {
  id: string
  email: string
  is_admin?: boolean
}
