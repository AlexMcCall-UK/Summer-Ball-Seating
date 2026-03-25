'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { supabase } from '@/lib/supabase'
import Link from 'next/link'

export default function AdminDashboard() {
  const router = useRouter()
  const [loading, setLoading] = useState(true)
  const [isAdmin, setIsAdmin] = useState(false)

  useEffect(() => {
    const checkAdminStatus = async () => {
      const { data, error } = await supabase.auth.getUser()
      
      if (error || !data.user) {
        router.push('/login')
        return
      }

      const isUserAdmin = data.user.user_metadata?.is_admin === true
      
      if (!isUserAdmin) {
        router.push('/seating')
        return
      }

      setIsAdmin(true)
      setLoading(false)
    }

    checkAdminStatus()
  }, [router])

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <h1 className="text-2xl font-bold text-foreground">Loading...</h1>
      </div>
    )
  }

  if (!isAdmin) {
    return null
  }

  return (
    <div className="min-h-screen bg-background py-12 px-4">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="mb-12">
          <div className="flex justify-between items-center mb-6">
            <div>
              <h1 className="text-4xl font-bold text-foreground mb-2">
                Admin Dashboard
              </h1>
              <p className="text-muted-foreground">Manage invitations and guests</p>
            </div>
            <Link
              href="/logout"
            className="px-4 py-2 rounded-lg bg-destructive hover:bg-destructive/80 text-destructive-foreground font-medium transition-colors"
            >
              Logout
            </Link>
          </div>
        </div>

        {/* Navigation */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          <Link
            href="/admin/dashboard"
            className="block p-6 rounded-lg bg-card shadow-md hover:shadow-lg transition"
          >
            <h3 className="font-bold text-foreground mb-2">
              Dashboard
            </h3>
            <p className="text-sm text-muted-foreground">
              View table occupancy
            </p>
          </Link>

          <Link
            href="/admin/invitations"
            className="block p-6 rounded-lg bg-card shadow-md hover:shadow-lg transition"
          >
            <h3 className="font-bold text-foreground mb-2">
              Invitations
            </h3>
            <p className="text-sm text-muted-foreground">
              Upload CSV and send emails
            </p>
          </Link>

          <Link
            href="/admin/guests"
            className="block p-6 rounded-lg bg-card shadow-md hover:shadow-lg transition"
          >
            <h3 className="font-bold text-foreground mb-2">
              Guests
            </h3>
            <p className="text-sm text-muted-foreground">
              View all guest information
            </p>
          </Link>

          <Link
            href="/admin/export"
            className="block p-6 rounded-lg bg-card shadow-md hover:shadow-lg transition"
          >
            <h3 className="font-bold text-foreground mb-2">
              Export
            </h3>
            <p className="text-sm text-muted-foreground">
              Download guest data to CSV
            </p>
          </Link>
        </div>

        <div className="mt-12">
          <button
            onClick={async () => {
              await supabase.auth.signOut()
              window.location.href = '/login'
            }}
            className="px-6 py-2 rounded bg-destructive hover:bg-destructive/80 text-destructive-foreground font-medium"
          >
            Sign Out
          </button>
        </div>
      </div>
    </div>
  )
}
