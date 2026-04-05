'use client'

import { useEffect } from 'react'
import { useRouter } from 'next/navigation'

export default function AuthCallbackPage() {
  const router = useRouter()

  useEffect(() => {
    // Callback page is no longer used with order ID authentication
    // Redirect to seating or login based on session status
    router.push('/seating')
  }, [router])

  return (
    <div className="min-h-screen flex items-center justify-center bg-background">
      <div className="text-center">
        <h1 className="text-3xl font-bold text-foreground mb-4">
          Redirecting...
        </h1>
        <p className="text-muted-foreground">
          Please wait.
        </p>
      </div>
    </div>
  )
}

