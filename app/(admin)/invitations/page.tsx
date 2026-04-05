'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { supabase } from '@/lib/supabase'
import Link from 'next/link'
import AdminNav from '@/components/AdminNav'
import { ArrowLeft } from 'lucide-react'

export default function InvitationsPage() {
  const router = useRouter()
  const [loading, setLoading] = useState(true)
  const [isAdmin, setIsAdmin] = useState(false)
  const [invitations, setInvitations] = useState<any[]>([])
  const [error, setError] = useState<string | null>(null)
  const [uploadProgress, setUploadProgress] = useState<string | null>(null)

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
      await fetchInvitations()
    }

    checkAdminStatus()
  }, [])

  const fetchInvitations = async () => {
    try {
      const { data, error } = await supabase
        .from('invitations')
        .select('*')
        .order('created_at', { ascending: false })

      if (error) throw error

      setInvitations(data || [])
    } catch (err) {
      console.error('Error fetching invitations:', err)
      setError('Failed to load invitations')
    } finally {
      setLoading(false)
    }
  }

  const handleCSVUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    try {
      setError(null)
      setUploadProgress('Parsing CSV...')
      const text = await file.text()
      const lines = text.trim().split('\n')

      if (lines.length < 2) {
        setError('CSV must have at least a header row and one data row')
        setUploadProgress(null)
        return
      }

      // Parse CSV headers (handling both tab and comma separated)
      const headerLine = lines[0]!
      const delimiter = headerLine.includes('\t') ? '\t' : ','
      const headers = headerLine.split(delimiter).map((h) => h.trim().toLowerCase())

      console.log('Headers found:', headers)

      // Find column indices - match ticketing system export format
      const uuidIndex = headers.findIndex((h) => h === 'uuid')
      const studentIdIndex = headers.findIndex((h) => h === 'student_id')
      const studentNameIndex = headers.findIndex((h) => h === 'student_name')
      const studentEmailIndex = headers.findIndex((h) => h === 'student_email')
      const quantityIndex = headers.findIndex((h) => h === 'quantity')
      const purchaseDateIndex = headers.findIndex((h) => h === 'purchase_date')

      console.log('Indices:', {
        uuidIndex,
        studentIdIndex,
        studentNameIndex,
        studentEmailIndex,
        quantityIndex,
        purchaseDateIndex,
      })

      if (
        uuidIndex === -1 ||
        studentNameIndex === -1 ||
        studentEmailIndex === -1
      ) {
        setError(
          `CSV must have "uuid", "student_name", and "student_email" columns. Found: ${headers.join(', ')}`
        )
        setUploadProgress(null)
        return
      }

      // Collect invitations to insert
      const invitationsToInsert = []

      for (let i = 1; i < lines.length; i++) {
        const line = lines[i]!
        if (!line.trim()) continue // Skip empty lines

        const parts = line.split(delimiter).map((p) => p.trim())
        const maxIndex = Math.max(
          uuidIndex,
          studentIdIndex,
          studentNameIndex,
          studentEmailIndex,
          quantityIndex,
          purchaseDateIndex
        )

        if (parts.length < maxIndex + 1) {
          console.warn(`Row ${i} has insufficient columns`)
          continue
        }

        const orderId = parts[uuidIndex]
        const studentId = studentIdIndex !== -1 ? parts[studentIdIndex] : null
        const studentName = parts[studentNameIndex]
        const studentEmail = parts[studentEmailIndex]
        const quantity = quantityIndex !== -1 ? parseInt(parts[quantityIndex], 10) : null
        const purchaseDate = purchaseDateIndex !== -1 ? parts[purchaseDateIndex] : null

        if (!orderId || !studentName || !studentEmail) {
          console.warn(
            `Row ${i} missing required fields: orderId=${orderId}, studentName=${studentName}, studentEmail=${studentEmail}`
          )
          continue
        }

        invitationsToInsert.push({
          order_id: orderId,
          email: studentEmail,
          student_id: studentId,
          student_name: studentName,
          quantity: quantity,
          purchase_date: purchaseDate,
        })
      }

      setUploadProgress(`Uploading ${invitationsToInsert.length} invitations...`)

      // Call admin API endpoint
      const { data: authData } = await supabase.auth.getSession()
      const token = authData.session?.access_token

      const response = await fetch('/api/admin/upload-invitations', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ invitations: invitationsToInsert }),
      })

      const result = await response.json()

      if (!response.ok) {
        setError(`Upload failed: ${result.error}`)
        setUploadProgress(null)
        return
      }

      const { insertedCount, skippedCount, errorCount, errors } = result

      const message = `Uploaded!\nInserted: ${insertedCount}, Skipped: ${skippedCount}${errorCount > 0 ? `, Errors: ${errorCount}` : ''}`
      alert(message)

      if (errorCount > 0) {
        setError(`Some rows failed to insert: ${errors.join('; ')}`)
      }

      await fetchInvitations()
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : String(err)
      console.error('Error uploading CSV:', err)
      setError(`Failed to upload CSV: ${errorMsg}`)
    } finally {
      setUploadProgress(null)
    }
  }

  const pendingCount = invitations.length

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
        <div className="max-w-4xl mx-auto">
          {/* Header */}
          <div className="mb-8">
            <Link href="/dashboard" className="flex items-center gap-2 text-primary hover:text-primary/80 mb-4">
              <ArrowLeft className="w-4 h-4" />
              Back to Dashboard
            </Link>
            <h1 className="text-4xl font-bold text-foreground mb-2">Import Ticketholders</h1>
            <p className="text-muted-foreground">Upload the CSV export from your ticketing system</p>
          </div>

        {error && (
          <div className="mb-6 p-4 bg-destructive/10 border border-destructive rounded-lg">
            <p className="text-destructive text-sm">{error}</p>
          </div>
        )}

        {/* CSV Upload Section */}
        <div className="bg-card rounded-lg p-6 shadow-md border border-border mb-8">
          <h2 className="text-xl font-bold text-foreground mb-4">Upload Ticketholders CSV</h2>
          <p className="text-sm text-muted-foreground mb-6">
            Required columns: <code className="bg-muted px-2 py-1 rounded text-xs">uuid</code>,{' '}
            <code className="bg-muted px-2 py-1 rounded text-xs">student_email</code>,{' '}
            <code className="bg-muted px-2 py-1 rounded text-xs">student_name</code>
          </p>
          {uploadProgress && (
            <div className="mb-4 p-3 bg-blue-50 border border-blue-200 rounded-lg">
              <p className="text-sm text-blue-700">{uploadProgress}</p>
              <div className="mt-2 w-full bg-gray-200 rounded-full h-2">
                <div className="bg-blue-600 h-2 rounded-full w-1/3 animate-pulse"></div>
              </div>
            </div>
          )}
          <div className="border-2 border-dashed border-border rounded-lg p-8 text-center hover:border-primary/50 transition">
            <input
              type="file"
              accept=".csv,.tsv"
              onChange={handleCSVUpload}
              disabled={uploadProgress !== null}
              className="block w-full cursor-pointer"
            />
            <p className="text-xs text-muted-foreground mt-2">Tab or comma separated values</p>
          </div>
        </div>

        {/* Ticketholders List */}
        <div className="bg-card rounded-lg p-6 shadow-md border border-border">
          <h2 className="text-xl font-bold text-foreground mb-4">
            Imported Ticketholders ({invitations.length})
          </h2>

          {invitations.length === 0 ? (
            <p className="text-muted-foreground text-sm py-8 text-center">
              No ticketholders imported yet. Upload a CSV file above.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border">
                    <th className="text-left py-3 px-4 font-semibold text-foreground">
                      Student Name
                    </th>
                    <th className="text-left py-3 px-4 font-semibold text-foreground">Email</th>
                    <th className="text-left py-3 px-4 font-semibold text-foreground">
                      Student ID
                    </th>
                    <th className="text-left py-3 px-4 font-semibold text-foreground">
                      Quantity
                    </th>
                    <th className="text-left py-3 px-4 font-semibold text-foreground">
                      Purchase Date
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {invitations.map((invitation) => (
                    <tr key={invitation.id} className="border-b border-border hover:bg-muted/50">
                      <td className="py-3 px-4 text-foreground font-medium">
                        {invitation.student_name}
                      </td>
                      <td className="py-3 px-4 text-foreground">{invitation.email}</td>
                      <td className="py-3 px-4 text-muted-foreground text-xs">
                        {invitation.student_id || '—'}
                      </td>
                      <td className="py-3 px-4 text-muted-foreground">
                        {invitation.quantity || '—'}
                      </td>
                      <td className="py-3 px-4 text-muted-foreground text-xs">
                        {invitation.purchase_date
                          ? new Date(invitation.purchase_date).toLocaleDateString()
                          : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
        </div>
      </div>
    </div>
  )
}
