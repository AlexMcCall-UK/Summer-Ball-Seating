import { supabase } from './supabase'
import type { User } from './types'

/**
 * Get the current authenticated user
 */
export async function getCurrentUser(): Promise<User | null> {
  const { data, error } = await supabase.auth.getUser()
  
  if (error || !data.user) {
    return null
  }

  return {
    id: data.user.id,
    email: data.user.email || '',
    is_admin: data.user.user_metadata?.is_admin || false,
  }
}

/**
 * Check if current user is admin
 */
export async function isUserAdmin(): Promise<boolean> {
  const user = await getCurrentUser()
  return user?.is_admin || false
}

/**
 * Authenticate with email and order ID
 */
export async function verifyOrderCredentials(email: string, order_id: string) {
  try {
    const response = await fetch('/api/auth/login', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ email, order_id }),
    })

    if (!response.ok) {
      const data = await response.json()
      return { error: new Error(data.error || 'Authentication failed') }
    }

    const data = await response.json()
    
    // Set the session in Supabase client
    if (data.session) {
      await supabase.auth.setSession({
        access_token: data.session.access_token,
        refresh_token: data.session.refresh_token,
      })
    }

    return { data }
  } catch (error) {
    console.error('Authentication error:', error)
    return { error: error instanceof Error ? error : new Error('Authentication failed') }
  }
}

/**
 * Sign out
 */
export async function signOut() {
  return await supabase.auth.signOut()
}

/**
 * Get base URL for redirect
 */
export function getBaseUrl(): string {
  if (typeof window !== 'undefined') {
    return window.location.origin
  }
  
  return process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'
}

/**
 * Get the next redirect URL based on user role
 */
export async function getNextRedirectUrl() {
  const isAdmin = await isUserAdmin()
  if (isAdmin) {
    return '/dashboard'
  }
  return '/seating'
}
