'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { supabase } from '@/lib/supabase'
import AdminNav from '@/components/AdminNav'
import { ArrowLeft, Download, AlertCircle } from 'lucide-react'
import { generateDietaryPDF } from './pdf-generator'

interface DietaryCount {
  vegan: number
  vegetarian: number
  halal: number
  kosher: number
  glutenFree: number
  lactoseIntolerant: number
}

interface SpecialCase {
  name: string
  tableNumber: number
  seatNumber: number
  dietary_requirement: string
  dietary_other: string | null
  hasMultipleDietary: boolean
}

interface DietaryItem {
  name: string
  tableNumber: number
  seatNumber: number
  dietary_requirement: string[]
  dietary_other: string | null
  primaryDietary: string
}

interface DietaryData {
  summary: {
    totalGuests: number
    dietaryCount: DietaryCount
  }
  specialCases: SpecialCase[]
  dietaryList: DietaryItem[]
}

export default function DietaryDashboard() {
  const router = useRouter()
  const [loading, setLoading] = useState(true)
  const [isAdmin, setIsAdmin] = useState(false)
  const [data, setData] = useState<DietaryData | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [exporting, setExporting] = useState(false)

  useEffect(() => {
    const checkAdminStatus = async () => {
      const { data: authData, error: authError } = await supabase.auth.getUser()

      if (authError || !authData.user) {
        router.push('/login')
        return
      }

      const isUserAdmin = authData.user.user_metadata?.is_admin === true

      if (!isUserAdmin) {
        router.push('/seating')
        return
      }

      setIsAdmin(true)
      await fetchDietaryData()
    }

    checkAdminStatus()
  }, [])

  const fetchDietaryData = async () => {
    try {
      setLoading(true)
      const { data: sessionData } = await supabase.auth.getSession()

      const response = await fetch('/api/admin/dietary-data', {
        headers: {
          Authorization: `Bearer ${sessionData?.session?.access_token || ''}`,
        },
      })

      if (!response.ok) {
        throw new Error('Failed to fetch dietary data')
      }

      const dietaryData = await response.json()
      setData(dietaryData)
      setError(null)
    } catch (err) {
      console.error('Error fetching dietary data:', err)
      setError('Failed to load dietary data')
    } finally {
      setLoading(false)
    }
  }

  const exportPDF = async () => {
    if (!data) return

    try {
      setExporting(true)
      
      // Call server action to generate PDF
      const pdfDataUri = await generateDietaryPDF(
        data.summary,
        data.specialCases,
        data.dietaryList
      )
      
      // Create a link and download the PDF
      const link = document.createElement('a')
      link.href = pdfDataUri
      link.download = `dietary-report-${new Date().toISOString().split('T')[0]}.pdf`
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
      
      setExporting(false)
    } catch (err) {
      console.error('Error exporting PDF:', err)
      setError(`Failed to export PDF: ${err instanceof Error ? err.message : 'Unknown error'}`)
      setExporting(false)
    }
  }

  if (!isAdmin) {
    return null
  }

  return (
    <div className="min-h-screen bg-background">
      <AdminNav />

      <div className="max-w-6xl mx-auto px-4 py-8">
        <div className="flex items-center gap-2 mb-8">
          <button
            onClick={() => router.back()}
            className="p-2 hover:bg-gray-200 dark:hover:bg-gray-800 rounded-lg transition-colors"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <h1 className="text-3xl font-bold">Dietary Requirements Dashboard</h1>
        </div>

        {error && (
          <div className="mb-6 p-4 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg flex items-center gap-2">
            <AlertCircle className="w-5 h-5 text-red-600 dark:text-red-400" />
            <p className="text-red-800 dark:text-red-400">{error}</p>
          </div>
        )}

        {loading ? (
          <div className="text-center py-12">
            <p className="text-gray-500 dark:text-gray-400">Loading dietary data...</p>
          </div>
        ) : data ? (
          <>
            <div className="mb-6">
              <button
                onClick={exportPDF}
                disabled={exporting}
                className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-400 text-white rounded-lg font-medium transition-colors"
              >
                <Download className="w-4 h-4" />
                {exporting ? 'Exporting...' : 'Export as PDF'}
              </button>
            </div>

            {/* SECTION 1: Summary Counts */}
            <div className="mb-8 bg-card border border-border rounded-lg p-6">
              <h2 className="text-2xl font-bold mb-6 text-foreground">
                Summary - Total Dietary Requirements
              </h2>
              <div className="text-sm text-muted-foreground mb-4">
                Total Guests with Seats: <span className="font-bold">{data.summary.totalGuests}</span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                <div className="bg-blue-100 dark:bg-blue-900/40 border border-blue-200 dark:border-blue-800 rounded-lg p-4">
                  <div className="text-sm font-medium text-blue-900 dark:text-blue-200">
                    Vegan
                  </div>
                  <div className="text-3xl font-bold text-blue-700 dark:text-blue-300">
                    {data.summary.dietaryCount.vegan}
                  </div>
                </div>
                <div className="bg-green-100 dark:bg-green-900/40 border border-green-200 dark:border-green-800 rounded-lg p-4">
                  <div className="text-sm font-medium text-green-900 dark:text-green-200">
                    Vegetarian
                  </div>
                  <div className="text-3xl font-bold text-green-700 dark:text-green-300">
                    {data.summary.dietaryCount.vegetarian}
                  </div>
                </div>
                <div className="bg-purple-100 dark:bg-purple-900/40 border border-purple-200 dark:border-purple-800 rounded-lg p-4">
                  <div className="text-sm font-medium text-purple-900 dark:text-purple-200">
                    Halal
                  </div>
                  <div className="text-3xl font-bold text-purple-700 dark:text-purple-300">
                    {data.summary.dietaryCount.halal}
                  </div>
                </div>
                <div className="bg-yellow-100 dark:bg-yellow-900/40 border border-yellow-200 dark:border-yellow-800 rounded-lg p-4">
                  <div className="text-sm font-medium text-yellow-900 dark:text-yellow-200">
                    Kosher
                  </div>
                  <div className="text-3xl font-bold text-yellow-700 dark:text-yellow-300">
                    {data.summary.dietaryCount.kosher}
                  </div>
                </div>
                <div className="bg-orange-100 dark:bg-orange-900/40 border border-orange-200 dark:border-orange-800 rounded-lg p-4">
                  <div className="text-sm font-medium text-orange-900 dark:text-orange-200">
                    Gluten Free
                  </div>
                  <div className="text-3xl font-bold text-orange-700 dark:text-orange-300">
                    {data.summary.dietaryCount.glutenFree}
                  </div>
                </div>
                <div className="bg-red-100 dark:bg-red-900/40 border border-red-200 dark:border-red-800 rounded-lg p-4">
                  <div className="text-sm font-medium text-red-900 dark:text-red-200">
                    Lactose Intolerant
                  </div>
                  <div className="text-3xl font-bold text-red-700 dark:text-red-300">
                    {data.summary.dietaryCount.lactoseIntolerant}
                  </div>
                </div>
              </div>
            </div>

            {/* SECTION 2: Special Cases */}
            <div className="mb-8 bg-card border border-border rounded-lg p-6">
              <h2 className="text-2xl font-bold mb-4 text-foreground">
                Special Cases
                <span className="text-sm font-normal text-muted-foreground ml-2">
                  (Multiple Requirements or Custom Notes)
                </span>
              </h2>

              {data.specialCases.length === 0 ? (
                <p className="text-muted-foreground">
                  No special cases found.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="bg-muted border-b border-border">
                      <tr>
                        <th className="px-4 py-2 text-left font-semibold text-foreground">
                          Name
                        </th>
                        <th className="px-4 py-2 text-center font-semibold text-foreground">
                          Table
                        </th>
                        <th className="px-4 py-2 text-center font-semibold text-foreground">
                          Seat
                        </th>
                        <th className="px-4 py-2 text-left font-semibold text-foreground">
                          Dietary Requirements
                        </th>
                        <th className="px-4 py-2 text-left font-semibold text-foreground">
                          Notes
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.specialCases.map((specialCase, idx) => (
                        <tr
                          key={idx}
                          className="border-b border-border hover:bg-muted/50"
                        >
                          <td className="px-4 py-3 text-foreground">{specialCase.name}</td>
                          <td className="px-4 py-3 text-center font-medium text-foreground">
                            {specialCase.tableNumber}
                          </td>
                          <td className="px-4 py-3 text-center font-medium text-foreground">
                            {specialCase.seatNumber}
                          </td>
                          <td className="px-4 py-3 text-foreground">
                            {specialCase.dietary_requirement}
                          </td>
                          <td className="px-4 py-3 text-muted-foreground">
                            {specialCase.dietary_other || '-'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* SECTION 3: Complete List by Dietary Type */}
            <div className="bg-card border border-border rounded-lg p-6">
              <h2 className="text-2xl font-bold mb-6 text-foreground">
                All Guests with Dietary Requirements
              </h2>

              {data.dietaryList.length === 0 ? (
                <p className="text-muted-foreground">
                  No guests with dietary requirements.
                </p>
              ) : (
                <div className="space-y-8">
                  {['Vegan', 'Vegetarian', 'Halal', 'Kosher', 'Gluten free', 'Lactose intolerant'].map(
                    (dietaryType) => {
                      const items = data.dietaryList.filter(
                        (item) =>
                          item.primaryDietary.toLowerCase() ===
                          dietaryType.toLowerCase()
                      )

                      if (items.length === 0) return null

                      return (
                        <div key={dietaryType}>
                          <h3 className="text-lg font-bold mb-3 text-foreground">
                            {dietaryType} <span className="text-muted-foreground font-normal">({items.length})</span>
                          </h3>
                          <div className="overflow-x-auto">
                            <table className="w-full text-sm">
                              <thead className="bg-muted border-b border-border">
                                <tr>
                                  <th className="px-4 py-2 text-left font-semibold text-foreground">
                                    Name
                                  </th>
                                  <th className="px-4 py-2 text-center font-semibold text-foreground">
                                    Table
                                  </th>
                                  <th className="px-4 py-2 text-center font-semibold text-foreground">
                                    Seat
                                  </th>
                                  <th className="px-4 py-2 text-left font-semibold text-foreground">
                                    Requirements
                                  </th>
                                  <th className="px-4 py-2 text-left font-semibold text-foreground">
                                    Notes
                                  </th>
                                </tr>
                              </thead>
                              <tbody>
                                {items.map((item, idx) => (
                                  <tr
                                    key={idx}
                                    className="border-b border-border hover:bg-muted/50"
                                  >
                                    <td className="px-4 py-3 text-foreground">{item.name}</td>
                                    <td className="px-4 py-3 text-center font-medium text-foreground">
                                      {item.tableNumber}
                                    </td>
                                    <td className="px-4 py-3 text-center font-medium text-foreground">
                                      {item.seatNumber}
                                    </td>
                                    <td className="px-4 py-3 text-foreground">
                                      {item.dietary_requirement.join(', ')}
                                    </td>
                                    <td className="px-4 py-3 text-muted-foreground">
                                      {item.dietary_other || '-'}
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        </div>
                      )
                    }
                  )}
                </div>
              )}
            </div>
          </>
        ) : null}
      </div>
    </div>
  )
}
