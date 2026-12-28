'use client'

import { useRouter } from 'next/navigation'
import { useState, useEffect, useRef } from 'react'
import Icon, { type IconName } from '@/components/Icon'
import type { SearchMode as Mode } from '@/lib/sheetSearch'
import type { SearchSuggestion, SuggestionType } from '@/lib/searchSuggestions'

const SUGGESTION_LABELS: Record<SuggestionType, { icon: IconName; label: string }> = {
  tag: { icon: 'tag', label: '태그' },
  artist: { icon: 'artist', label: '아티스트' },
  title: { icon: 'song', label: '곡명' },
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
  const [suggestions, setSuggestions] = useState<SearchSuggestion[]>([])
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

  // 추천 단어
  useEffect(() => {
    if (!typing || value.trim().length === 0) return
    let cancelled = false
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/search-suggestions?${new URLSearchParams({ q: value.trim(), mode })}`)
        if (!res.ok) throw new Error('추천을 불러오지 못했습니다.')
        const data: SearchSuggestion[] = await res.json()
        if (cancelled) return
        // 이미 선택된 태그는 드롭다운에서 제외
        const filtered = data.filter(s => s.type !== 'tag' || !selectedTags.includes(s.name))
        setSuggestions(filtered)
        setShowSuggestions(filtered.length > 0)
      } catch {
        if (!cancelled) { setSuggestions([]); setShowSuggestions(false) }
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

  const handleSelect = ({ type, name }: SearchSuggestion) => {
    setTyping(false)
    setSuggestions([])
    setShowSuggestions(false)
    if (type === 'tag') {
      const next = mode === 'tag' ? [...selectedTags, name] : [name]
      setSelectedTags(next)
      setValue('')
      navigate('', 'tag', next)
    } else {
      setValue(name)
      navigate(name, 'title')
    }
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
      <form onSubmit={handleSearch} className="relative flex gap-2">
        <div className="flex-1 min-w-0">
          {/* 태그 모드: 선택된 태그 칩 + 입력창 */}
          <div className={`field-focus flex flex-wrap items-center gap-1.5 bg-white border rounded-lg px-3 transition-colors ${showSuggestions ? 'border-gray-500' : 'border-gray-300'} ${mode === 'tag' && selectedTags.length > 0 ? 'py-1.5' : 'py-0'}`}>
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
              onFocus={() => { if (suggestions.length > 0) setShowSuggestions(true) }}
              placeholder={placeholder}
              className={`flex-1 min-w-[120px] text-sm text-gray-800 outline-none bg-transparent placeholder:text-gray-300 ${mode === 'tag' && selectedTags.length > 0 ? 'py-1' : 'py-2.5'}`}
            />
          </div>

          {/* 추천 단어. 좁은 화면에서 이름이 덜 잘리도록 검색 줄 전체 폭을 쓴다 */}
          {showSuggestions && (
            <div className="absolute top-full left-0 right-0 mt-1 max-h-[50vh] overflow-y-auto overscroll-contain bg-white rounded-lg floating-surface z-50">
              {suggestions.map(suggestion => (
                <button
                  key={`${suggestion.type}:${suggestion.name}`}
                  type="button"
                  onClick={() => handleSelect(suggestion)}
                  className="w-full text-left px-3 py-2 text-sm hover:bg-gray-50 flex items-center gap-2 transition-colors"
                >
                  <span className="flex w-[4.75rem] shrink-0 items-center gap-1 text-xs text-gray-500">
                    <Icon name={SUGGESTION_LABELS[suggestion.type].icon} />
                    {SUGGESTION_LABELS[suggestion.type].label}
                  </span>
                  <span className="min-w-0 flex-1 truncate text-gray-700">
                    {suggestion.type === 'tag' && '#'}{suggestion.name}
                  </span>
                  <span className="shrink-0 text-xs text-gray-500">{suggestion.count}개</span>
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
