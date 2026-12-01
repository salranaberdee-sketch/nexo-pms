'use client'

import { useProfile } from '@/lib/profile-context'
import { useRouter } from 'next/navigation'
import { useEffect } from 'react'
import Settings from '@/components/Settings'

// Client-side admin guard for the settings page.
// Defence-in-depth: Supabase RLS blocks writes for non-admins at the DB level.
export default function SettingsGuard() {
  const profile = useProfile()
  const router  = useRouter()

  useEffect(() => {
    if (profile.role !== 'admin') {
      router.replace('/dashboard')
    }
  }, [profile.role, router])

  if (profile.role !== 'admin') return null

  return <Settings />
}
