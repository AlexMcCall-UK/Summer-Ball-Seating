'use client'

import { useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { supabase } from '@/lib/supabase'

export default function LogoutPage() {
  const router = useRouter()

  useEffect(() => {
    const logout = async () => {
      // Sign out from Supabase
      await supabase.auth.signOut()
      
      // Redirect to login page
      router.push('/login')
    }

    logout()
  }, [router])

  return (
    <div className="min-h-screen flex items-center justify-center bg-background">
      <div className="text-center">
        <h1 className="text-2xl font-bold text-foreground mb-4">
          Logging you out...
        </h1>
        <p className="text-muted-foreground">You will be redirected to the login page.</p>
      </div>
    </div>
  )
}
