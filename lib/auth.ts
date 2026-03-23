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
 * Sign in with email (magic link)
 */
export async function signInWithEmail(email: string) {
  return await supabase.auth.signInWithOtp({
    email,
    options: {
      emailRedirectTo: `${getBaseUrl()}/auth/callback`,
    },
  })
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
    return '/admin/dashboard'
  }
  return '/seating'
}
