'use client'

import { useState } from 'react'
import Icon from '@/components/Icon'

export default function ShareButton({ path }: { path: string }) {
  const [copied, setCopied] = useState(false)

  const handleShare = () => {
    const url = `${window.location.origin}${path}`
    navigator.clipboard.writeText(url).then(() => {
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    })
  }

  return (
    <button
      onClick={handleShare}
      className="inline-flex items-center gap-1 text-xs px-3 py-1.5 rounded-lg border border-gray-200 text-gray-500 hover:text-gray-700 hover:border-gray-300 transition-colors"
    >
      {copied ? <><Icon name="check" />링크 복사됨!</> : <><Icon name="link" />공유하기</>}
    </button>
  )
}