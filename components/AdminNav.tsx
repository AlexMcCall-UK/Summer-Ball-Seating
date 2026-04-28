'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { supabase } from '@/lib/supabase'
import { LayoutDashboard, Mail, Users, Download, LogOut, Shield, Armchair, Utensils, Grid3x3 } from 'lucide-react'

export default function AdminNav() {
  const pathname = usePathname()

  const navItems = [
    {
      href: '/dashboard',
      label: 'Dashboard',
      icon: LayoutDashboard,
    },
    {
      href: '/invitations',
      label: 'Invitations',
      icon: Mail,
    },
    {
      href: '/guests',
      label: 'Guests',
      icon: Users,
    },
    {
      href: '/dietary',
      label: 'Dietary',
      icon: Utensils,
    },
    {
      href: '/table-management',
      label: 'Tables',
      icon: Grid3x3,
    },
    {
      href: '/export',
      label: 'Export',
      icon: Download,
    },
    {
      href: '/admins',
      label: 'Admins',
      icon: Shield,
    },
    {
      href: '/seating',
      label: 'Choose Seat',
      icon: Armchair,
    },
  ]

  const isActive = (href: string) => pathname === href

  return (
    <nav className="bg-card border-b border-border shadow-sm sticky top-0 z-50">
      <div className="max-w-7xl mx-auto px-4 py-4">
        <div className="flex items-center justify-between gap-4 mb-4 flex-wrap">
          <Link href="/dashboard" className="flex items-center gap-2">
            <div className="w-8 h-8 bg-primary rounded-lg flex items-center justify-center">
              <LayoutDashboard className="w-5 h-5 text-primary-foreground" />
            </div>
            <span className="font-bold text-foreground text-lg">Summer Ball</span>
          </Link>
          
          <button
            onClick={async () => {
              await supabase.auth.signOut()
              window.location.href = '/login'
            }}
            className="flex items-center gap-2 px-3 py-2 rounded-lg bg-destructive/10 hover:bg-destructive/20 text-destructive font-medium transition-colors text-sm flex-shrink-0"
          >
            <LogOut className="w-4 h-4" />
            <span className="hidden sm:inline">Logout</span>
            <span className="sm:hidden">Exit</span>
          </button>
        </div>

        <div className="flex gap-2 flex-wrap">
          {navItems.map((item) => {
            const Icon = item.icon
            const active = isActive(item.href)
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-2 px-4 py-2 rounded-lg font-medium transition-colors ${
                  active
                    ? 'bg-primary text-primary-foreground'
                    : 'bg-muted hover:bg-muted/80 text-foreground'
                }`}
              >
                <Icon className="w-4 h-4" />
                {item.label}
              </Link>
            )
          })}
        </div>
      </div>
    </nav>
  )
}
