'use client'

import { useState, useRef, useEffect } from 'react'
import Icon from '@/components/Icon'
import { isChoseongOnly } from '@/lib/choseong'
import { cleanTagName } from '@/lib/tagName'

interface TagSuggestion {
  id: string
  name: string
  _count: { callSheets: number }
}

interface Props {
  tags: string[]
  onChange: (tags: string[]) => void
}

export default function TagInput({ tags, onChange }: Props) {
  const [input, setInput] = useState('')
  const [suggestions, setSuggestions] = useState<TagSuggestion[]>([])
  const [showSug, setShowSug] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    const q = input.trim()
    if (!q) return
    
    const timer = setTimeout(() => {
      fetch(`/api/tags?q=${encodeURIComponent(q)}`)
        .then(r => r.json())
        .then(data => { setSuggestions(data); setShowSug(data.length > 0) })
    }, 300) // 300ms 대기 후 호출

    return () => clearTimeout(timer)
  }, [input])

  const addTag = (name: string) => {
    const trimmed = cleanTagName(name)
    if (!trimmed || tags.includes(trimmed)) { setInput(''); setSuggestions([]); setShowSug(false); return }
    onChange([...tags, trimmed])
    setInput('')
    setSuggestions([])
    setShowSug(false)
    inputRef.current?.focus()
  }

  const removeTag = (name: string) => {
    onChange(tags.filter(t => t !== name))
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.nativeEvent.isComposing) return  // 한글 IME 조합 중에는 모든 키 무시
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault()
      if (!isChoseongOnly(cleanTagName(input))) addTag(input) // 초성은 추천에서 고를 때만 쓴다
    }
    if (e.key === 'Backspace' && !input && tags.length > 0) {
      removeTag(tags[tags.length - 1])
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <span className="flex items-center gap-1 text-xs font-medium text-gray-400"><Icon name="tag" />태그</span>

      {/* 태그 칩 + 입력 */}
      <div className="relative flex flex-wrap gap-1.5 items-center bg-white border border-gray-200 rounded-lg px-3 py-2 focus-within:border-gray-400 transition-colors min-h-[40px]">
        {tags.map(tag => (
          <span key={tag}
            className="inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-full bg-gray-100 text-gray-600 border border-gray-200">
            #{tag}
            <button onClick={() => removeTag(tag)} aria-label={`${tag} 태그 삭제`}
              className="text-gray-400 hover:text-red-400 transition-colors leading-none">
              <Icon name="close" />
            </button>
          </span>
        ))}
        <input
          ref={inputRef}
          value={input}
          onChange={e => {
            setInput(e.target.value)
            if (!e.target.value.trim()) { setSuggestions([]); setShowSug(false) }
          }}
          onKeyDown={handleKeyDown}
          onBlur={() => setTimeout(() => setShowSug(false), 150)}
          onFocus={() => input && setShowSug(suggestions.length > 0)}
          placeholder={tags.length === 0 ? '태그 입력 후 Enter (예: PSYCHIC FEVER 생탄)' : ''}
          className="flex-1 min-w-[120px] text-xs outline-none bg-transparent text-gray-700 placeholder:text-gray-300"
        />

        {/* 자동완성 드롭다운 */}
        {showSug && (
          <div className="absolute top-full left-0 right-0 z-50 mt-1 bg-white rounded-lg floating-surface max-h-[50vh] overflow-y-auto overscroll-contain">
            {suggestions.map(s => (
              <div key={s.id} onMouseDown={() => addTag(s.name)}
                className="flex items-center justify-between px-3 py-2 cursor-pointer hover:bg-gray-50 border-b border-gray-100 last:border-0">
                <span className="text-sm text-gray-700">#{s.name}</span>
                <span className="text-xs text-gray-400">{s._count.callSheets}개 콜표</span>
              </div>
            ))}
          </div>
        )}
      </div>
      <p className="text-xs text-gray-300">쉼표 또는 Enter로 추가, 기존 태그 자동완성 지원</p>
    </div>
  )
}
