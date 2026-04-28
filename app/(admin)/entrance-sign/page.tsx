'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { supabase } from '@/lib/supabase'
import AdminNav from '@/components/AdminNav'
import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'
import type { Tables } from '@/lib/types'

interface TableInfo extends Tables {
  occupied_seats?: number
}

export default function EntranceSignPage() {
  const router = useRouter()
  const [loading, setLoading] = useState(true)
  const [isAdmin, setIsAdmin] = useState(false)
  const [tables, setTables] = useState<TableInfo[]>([])
  const [error, setError] = useState<string | null>(null)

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
      await fetchTableData()
    }

    checkAdminStatus()
  }, [router])

  const fetchTableData = async () => {
    try {
      setLoading(true)
      setError(null)

      const { data, error } = await supabase
        .from('tables')
        .select('*')
        .order('table_number', { ascending: true })

      if (error) throw error

      setTables(data || [])
    } catch (err) {
      console.error('Error fetching table data:', err)
      setError('Failed to load table data')
    } finally {
      setLoading(false)
    }
  }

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
    <div className="min-h-screen bg-background">
      <AdminNav />
      <div className="py-12 px-4">
        <div className="max-w-7xl mx-auto">
          {/* Header */}
          <div className="mb-8">
            <Link
              href="/dashboard"
              className="flex items-center gap-2 text-primary hover:text-primary/80 mb-4"
            >
              <ArrowLeft className="w-4 h-4" />
              Back to Dashboard
            </Link>
            <h1 className="text-4xl font-bold text-foreground mb-2">Entrance Sign</h1>
            <p className="text-muted-foreground">
              Display signage showing which guests are seated at each table
            </p>
          </div>

          {/* Status Messages */}
          {error && (
            <div className="mb-6 rounded-lg bg-destructive/10 border border-destructive p-4">
              <p className="text-destructive">{error}</p>
            </div>
          )}

          {/* Tables Display */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {tables.map(table => (
              <div
                key={table.id}
                className="rounded-lg border-2 border-border bg-card p-6"
              >
                <h2 className="text-2xl font-bold text-foreground mb-2">
                  Table {table.table_number}
                </h2>
                <p className="text-sm text-muted-foreground mb-4">
                  Capacity: {table.max_seats} seats
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
