'use client'

import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { useRouter } from 'next/navigation'
import type { User } from '@supabase/supabase-js'

export default function AuthButton() {
  const router = useRouter()
  const [user, setUser] = useState<User | null>(null)

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setUser(session?.user ?? null)
    })
  }, [])

  if (user) return (
    <button onClick={() => router.push('/my')}
      className="whitespace-nowrap text-xs sm:text-sm px-2 sm:px-4 py-2.5 sm:py-2 rounded-lg border border-gray-200 text-gray-600 hover:text-gray-900 hover:border-gray-400 transition-colors">
      My Page
    </button>
  )

  return (
    <button onClick={() => router.push('/login')}
      className="whitespace-nowrap text-xs sm:text-sm px-2 sm:px-4 py-2.5 sm:py-2 rounded-lg border border-gray-200 text-gray-600 hover:text-gray-900 hover:border-gray-400 transition-colors">
      로그인
    </button>
  )
}