'use client'

import { useState } from 'react'
import { supabase } from '@/lib/supabase'
import { useRouter } from 'next/navigation'
import Icon from '@/components/Icon'
import { inviteReturnPath } from '@/lib/inviteReturn'

export default function LoginPage() {
  const router = useRouter()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [isSignUp, setIsSignUp] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  // 초대 화면은 주소를 새로 연다. router.push로 가면 배포본에서 '#토큰'이 두 번 붙어 초대를 못 읽는다
  const goNext = () => {
    const invitePath = inviteReturnPath()
    if (invitePath) window.location.assign(invitePath)
    else router.push('/setup')
  }

  const handleSubmit = async () => {
    setLoading(true)
    setError('')
    setMessage('')

    if (isSignUp) {
      const { data, error } = await supabase.auth.signUp({ email, password })
      if (error) setError(error.message)
      else if (!data.session && inviteReturnPath()) {
        setIsSignUp(false)
        setMessage('이메일에서 가입을 확인한 다음 이 탭에서 로그인해 주세요.')
      } else goNext()
    } else {
      const { error } = await supabase.auth.signInWithPassword({ email, password })
      if (error) setError('이메일 또는 비밀번호가 틀렸어요')
      else goNext()
    }
    setLoading(false)
  }

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center px-4">
      <div className="w-full max-w-sm bg-white rounded-2xl shadow-sm border border-gray-100 p-8">
        <div className="mb-8 text-center">
          <span className="text-2xl"><Icon name="megaphone" /></span>
          <h1 className="text-xl font-black text-gray-900 mt-2">믹스콜 에디터</h1>
          <p className="text-sm text-gray-400 mt-1">
            {isSignUp ? '계정을 만들어요' : '로그인해서 시작해요'}
          </p>
        </div>

        <div className="flex flex-col gap-3">
          <input
            type="email"
            value={email}
            onChange={e => setEmail(e.target.value)}
            placeholder="이메일"
            className="w-full border border-gray-200 rounded-lg px-4 py-2.5 text-sm text-gray-800 outline-none focus:border-gray-400 placeholder:text-gray-300"
          />
          <input
            type="password"
            value={password}
            onChange={e => setPassword(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && handleSubmit()}
            placeholder="비밀번호"
            className="w-full border border-gray-200 rounded-lg px-4 py-2.5 text-sm text-gray-800 outline-none focus:border-gray-400 placeholder:text-gray-300"
          />

          {error && <p className="text-xs text-red-500">{error}</p>}
          {message && <p className="text-xs text-green-500">{message}</p>}

          <button
            onClick={handleSubmit}
            disabled={loading || !email || !password}
            className="w-full bg-gray-900 text-white rounded-lg py-2.5 text-sm font-medium hover:bg-gray-700 disabled:opacity-30 transition-colors mt-1"
          >
            {loading ? '처리 중…' : isSignUp ? '회원가입' : '로그인'}
          </button>

          <button
            onClick={() => { setIsSignUp(!isSignUp); setError(''); setMessage('') }}
            className="text-xs text-gray-400 hover:text-gray-600 transition-colors text-center"
          >
            {isSignUp ? <>이미 계정이 있어요 <Icon name="right" /> 로그인</> : <>계정이 없어요 <Icon name="right" /> 회원가입</>}
          </button>
        </div>
      </div>
    </div>
  )
}
