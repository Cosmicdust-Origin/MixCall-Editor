'use client'

import { useRouter } from 'next/navigation'
import { useState, useEffect, useRef } from 'react'
import Icon from '@/components/Icon'
import type { SearchMode as Mode } from '@/lib/sheetSearch'

interface TagSuggestion {
  id: string
  name: string
  _count: { callSheets: number }
}

interface Props {
  defaultValue?: string       // 입력창에 보여줄 검색어
  defaultMode?: Mode
  defaultTags?: string[]      // 태그 모드 초기 선택 태그
}

export default function SearchBar({ defaultValue, defaultMode = 'all', defaultTags = [] }: Props) {
  const router = useRouter()
  const [value, setValue] = useState(defaultValue || '')
  const [mode, setMode] = useState<Mode>(defaultMode)
  const [selectedTags, setSelectedTags] = useState<string[]>(defaultTags)
  const [suggestions, setSuggestions] = useState<TagSuggestion[]>([])
  const [showSuggestions, setShowSuggestions] = useState(false)
  const [typing, setTyping] = useState(false) // 입력 중일 때만 추천을 띄운다 (검색 직후에는 띄우지 않음)
  const containerRef = useRef<HTMLDivElement>(null)

  // 외부 클릭 시 드롭다운 닫기
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setShowSuggestions(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  // 태그 자동완성
  useEffect(() => {
    if (!typing || mode !== 'tag' || value.trim().length === 0) return
    let cancelled = false
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/tags?q=${encodeURIComponent(value.trim())}`)
        const data = await res.json()
        if (cancelled) return
        // 이미 선택된 태그는 드롭다운에서 제외
        const filtered = data.filter((t: TagSuggestion) => !selectedTags.includes(t.name))
        setSuggestions(filtered)
        setShowSuggestions(filtered.length > 0)
      } catch {
        if (!cancelled) setSuggestions([])
      }
    }, 200)
    return () => { cancelled = true; clearTimeout(timer) }
  }, [value, mode, selectedTags, typing])

  const navigate = (query: string, searchMode: Mode, tags: string[] = []) => {
    const params = new URLSearchParams()
    if (query) params.set('q', query)
    tags.forEach(t => params.append('tag', t))
    if (query && searchMode !== 'all') params.set('mode', searchMode)
    const qs = params.toString()
    router.push(qs ? `/?${qs}` : '/')
  }

  const handleTagSelect = (tagName: string) => {
    const next = [...selectedTags, tagName]
    setSelectedTags(next)
    setValue('')
    setSuggestions([])
    setShowSuggestions(false)
    navigate('', 'tag', next)
  }

  const handleTagRemove = (tagName: string) => {
    const next = selectedTags.filter(t => t !== tagName)
    setSelectedTags(next)
    navigate(defaultValue ?? '', 'tag', next)
  }

  const handleModeChange = (newMode: Mode) => {
    setMode(newMode)
    setSelectedTags([])
    setValue('')
    setSuggestions([])
    setShowSuggestions(false)
  }

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault()
    setShowSuggestions(false)
    setTyping(false)
    // 직접 입력한 말은 일부만 맞아도 찾는다. 정확히 그 태그만 보려면 추천이나 카드의 태그를 누른다
    navigate(value.trim(), mode, mode === 'tag' ? selectedTags : [])
  }

  const hasFilter = !!value || (mode === 'tag' && selectedTags.length > 0)

  const placeholder =
    mode === 'tag'
      ? selectedTags.length > 0 ? '태그 추가...' : '태그로 검색...'
      : mode === 'title' ? '곡명 또는 아티스트로 검색...'
      : '곡명, 아티스트, 태그로 검색...'

  return (
    <div className="mb-4" ref={containerRef}>
      <form onSubmit={handleSearch} className="flex gap-2">
        <div className="flex-1 relative">
          {/* 태그 모드: 선택된 태그 칩 + 입력창 */}
          <div className={`flex flex-wrap items-center gap-1.5 bg-white border rounded-lg px-3 shadow-sm transition-colors ${showSuggestions ? 'border-gray-400' : 'border-gray-200'} ${mode === 'tag' && selectedTags.length > 0 ? 'py-1.5' : 'py-0'}`}>
            {mode === 'tag' && selectedTags.map(tag => (
              <span key={tag} className="inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-full bg-gray-100 text-gray-600 border border-gray-200 shrink-0">
                #{tag}
                <button
                  type="button"
                  aria-label={`${tag} 태그 삭제`}
                  onMouseDown={e => { e.preventDefault(); handleTagRemove(tag) }}
                  className="text-gray-400 hover:text-red-400 transition-colors leading-none"
                ><Icon name="close" /></button>
              </span>
            ))}
            <input
              value={value}
              onChange={e => {
                setValue(e.target.value)
                setTyping(true)
                if (e.target.value.trim().length === 0) { setSuggestions([]); setShowSuggestions(false) }
              }}
              onFocus={() => { if (mode === 'tag' && suggestions.length > 0) setShowSuggestions(true) }}
              placeholder={placeholder}
              className={`flex-1 min-w-[120px] text-sm text-gray-800 outline-none bg-transparent placeholder:text-gray-300 ${mode === 'tag' && selectedTags.length > 0 ? 'py-1' : 'py-2.5'}`}
            />
          </div>

          {/* 태그 자동완성 드롭다운 */}
          {showSuggestions && (
            <div className="absolute top-full left-0 right-0 mt-1 bg-white border border-gray-200 rounded-lg shadow-lg z-50 overflow-hidden">
              {suggestions.map(tag => (
                <button
                  key={tag.id}
                  type="button"
                  onMouseDown={() => handleTagSelect(tag.name)}
                  className="w-full text-left px-4 py-2.5 text-sm hover:bg-gray-50 flex items-center justify-between transition-colors"
                >
                  <span className="text-gray-700">#{tag.name}</span>
                  <span className="text-xs text-gray-400">{tag._count.callSheets}개</span>
                </button>
              ))}
            </div>
          )}
        </div>

        <button type="submit"
          className="px-4 py-2.5 rounded-lg bg-gray-900 text-white text-sm hover:bg-gray-700 transition-colors shrink-0">
          검색
        </button>
        {hasFilter && (
          <button type="button"
            aria-label="검색 조건 지우기"
            onClick={() => { setValue(''); setSuggestions([]); setShowSuggestions(false); setSelectedTags([]); router.push('/') }}
            className="px-3 py-2.5 rounded-lg border border-gray-200 text-gray-400 text-sm hover:text-gray-600 transition-colors shrink-0">
            <Icon name="close" />
          </button>
        )}
      </form>

      {/* 검색 모드 토글 */}
      <div className="flex gap-1.5 mt-2">
        {([
          { key: 'all', label: '전체' },
          { key: 'tag', label: '# 태그' },
          { key: 'title', label: '곡명/아티스트' },
        ] as { key: Mode; label: string }[]).map(({ key, label }) => (
          <button
            key={key}
            type="button"
            onClick={() => handleModeChange(key)}
            className={`text-xs px-3 py-1 rounded-full border transition-colors ${
              mode === key
                ? 'bg-gray-800 border-gray-800 text-white'
                : 'border-gray-200 text-gray-500 hover:border-gray-300 hover:text-gray-700'
            }`}
          >
            {label}
          </button>
        ))}
      </div>
    </div>
  )
}
