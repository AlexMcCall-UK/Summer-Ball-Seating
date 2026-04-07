'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { verifyOrderCredentials } from '@/lib/auth'

export default function LoginPage() {
  const router = useRouter()
  const [email, setEmail] = useState('')
  const [orderId, setOrderId] = useState('')
  const [loading, setLoading] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError(null)

    const result = await verifyOrderCredentials(email, orderId)

    if (result.error) {
      setError(result.error.message)
      setLoading(false)
    } else {
      setSubmitted(true)
      // Redirect to appropriate page after a short delay
      setTimeout(() => {
        router.push('/seating')
      }, 1000)
    }
  }

  if (submitted) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background py-12 px-4 sm:px-6 lg:px-8">
        <div className="max-w-md w-full">
          <div className="bg-white rounded-lg shadow-lg p-8">
            <div className="text-center">
              <h1 className="text-3xl font-bold text-gray-900 mb-4">
                Authentication Successful
              </h1>
              <p className="text-gray-700 mb-6">
                Welcome! Redirecting you to seat selection...
              </p>
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto"></div>
            </div>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-background py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-md w-full">
        <div className="bg-white rounded-lg shadow-lg p-8">
          <div className="text-center mb-8">
            <h1 className="text-3xl font-bold text-gray-900 mb-2">
              Summer Ball Seating
            </h1>
            <p className="text-gray-700">
              Select your seat for the ball on May 8th
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-6">
            <div>
              <label htmlFor="email" className="block text-sm font-medium text-gray-900">
                Email address
              </label>
              <input
                id="email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm text-gray-900 placeholder-gray-500 focus:outline-none focus:ring-primary focus:border-primary"
                placeholder="you@example.com"
              />
              <p className="mt-1 text-xs text-gray-500">
                Use the email address associated with your Engage account (your university email or whichever email you used to sign up for participant membership).
              </p>
            </div>

            <div>
              <label htmlFor="orderId" className="block text-sm font-medium text-gray-900">
                Order confirmation ID
              </label>
              <input
                id="orderId"
                type="text"
                required
                value={orderId}
                onChange={(e) => setOrderId(e.target.value.toUpperCase())}
                className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm text-gray-900 placeholder-gray-500 focus:outline-none focus:ring-primary focus:border-primary"
                placeholder="e.g. K9HXLP2M8T"
              />
              <p className="mt-1 text-xs text-gray-500">
                Found on the{' '}
                <a
                  href="https://engage.luu.org.uk/auth/events"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-primary hover:text-primary/80 underline"
                >
                  Engage dashboard
                </a>
                . Enter it without the leading hash (#). This will also be sent to your email just after seat selection opens. This is NOT the Purchase ID in the purchase confirmation email from engage.
              </p>
            </div>

            {error && (
              <div className="rounded-md bg-destructive/10 p-4">
                <p className="text-sm text-destructive">{error}</p>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full flex justify-center py-2 px-4 border border-transparent rounded-md shadow-sm text-sm font-medium text-primary-foreground bg-primary hover:bg-primary/80 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary disabled:opacity-50"
            >
              {loading ? 'Verifying...' : 'Login'}
            </button>
          </form>
        </div>
      </div>
    </div>
  )
}
