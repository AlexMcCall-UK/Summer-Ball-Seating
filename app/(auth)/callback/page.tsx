'use client'

import { useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { supabase } from '@/lib/supabase'
import { getNextRedirectUrl } from '@/lib/auth'

export default function AuthCallbackPage() {
  const router = useRouter()

  useEffect(() => {
    const handleCallback = async () => {
      // Get the code from the URL
      const hash = window.location.hash
      
      if (hash) {
        // Supabase will automatically exchange the code for a session
        // when we call getSession()
        const { data, error } = await supabase.auth.getSession()

        if (error) {
          console.error('Auth error:', error)
          router.push('/login?error=' + encodeURIComponent(error.message))
          return
        }

        if (data?.session) {
          // Session created successfully
          // Get the next redirect URL based on user role
          const nextUrl = await getNextRedirectUrl()
          router.push(nextUrl)
        } else {
          // No session, redirect to login
          router.push('/login')
        }
      } else {
        router.push('/login')
      }
    }

    handleCallback()
  }, [router])

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-purple-50 to-blue-50">
      <div className="text-center">
        <h1 className="text-3xl font-bold text-gray-900 mb-4">
          Signing you in...
        </h1>
        <p className="text-gray-600">
          Please wait while we authenticate you.
        </p>
      </div>
    </div>
  )
}
