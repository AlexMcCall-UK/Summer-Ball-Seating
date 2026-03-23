import { redirect } from 'next/navigation'

export default function Home() {
  // TODO: Check auth status and redirect accordingly
  // For now, redirect to login
  redirect('/login')
}
