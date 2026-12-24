'use client'

import { useEffect, useRef, useState } from 'react'
import VideoLinkInput from './VideoLinkInput'
import { useAdvancedEditor } from './EditorModeContext'
import Icon from '@/components/Icon'

interface Props {
  type: 'lyric' | 'mix' | 'interlude' | 'performance'
  isFirst: boolean
  isLast: boolean
  referenceUrl?: string
  onReferenceUrlChange: (url: string) => void
  note?: string
  onNoteChange: (note: string) => void
  onMoveUp: () => void
  onMoveDown: () => void
  onDelete: () => void
  onDuplicate: () => void
  onMergeWithPrev?: () => void
  onCopyMix?: () => void
  onPasteMix?: () => void
  mixPasteCount?: number
  onInsertLyric: () => void
  onInsertMix: () => void
  onInsertInterlude: () => void
  onInsertPerformance: () => void
  children: React.ReactNode
}

export default function BlockWrapper({
  type, isFirst, isLast,
  referenceUrl, onReferenceUrlChange,
  note = '', onNoteChange,
  onMoveUp, onMoveDown, onDelete, onDuplicate, onMergeWithPrev,
  onCopyMix, onPasteMix, mixPasteCount,
  onInsertLyric, onInsertMix, onInsertInterlude, onInsertPerformance,
  children
}: Props) {
  const advanced = useAdvancedEditor()
  const [hover, setHover] = useState(false)
  const [noteOpen, setNoteOpen] = useState(Boolean(note))
  const [mixCopied, setMixCopied] = useState(false)
  const copiedTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => () => {
    if (copiedTimerRef.current) clearTimeout(copiedTimerRef.current)
  }, [])

  const handleCopyMix = () => {
    onCopyMix?.()
    setMixCopied(true)
    if (copiedTimerRef.current) clearTimeout(copiedTimerRef.current)
    copiedTimerRef.current = setTimeout(() => setMixCopied(false), 1500)
  }

  const styles = {
    lyric: {
      border: hover ? 'border-gray-400' : 'border-gray-300',
      bg: 'bg-white',
      label: 'LYRIC',
      labelColor: 'text-gray-500 bg-white',
    },
    mix: {
      border: hover ? 'border-red-400' : 'border-red-200',
      bg: 'bg-red-50',
      label: 'MIX',
      labelColor: 'text-red-400 bg-red-50',
    },
    interlude: {
      border: hover ? 'border-blue-400' : 'border-blue-200',
      bg: 'bg-blue-50',
      label: 'SECTION',
      labelColor: 'text-blue-400 bg-blue-50',
    },
    performance: {
      border: hover ? 'border-purple-400' : 'border-purple-200',
      bg: 'bg-purple-50',
      label: 'PERFORMANCE',
      labelColor: 'text-purple-400 bg-purple-50',
    },
  }[type]

  return (
    <div
      className={`relative rounded-xl border ${styles.border} ${styles.bg} transition-colors shadow-sm`}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
    >
      <span className={`absolute -top-2.5 left-3 text-[10px] font-bold tracking-widest px-1 ${styles.labelColor}`}>
        {styles.label}
      </span>

      <div className="p-4 pt-5">
        {children}
        {noteOpen || Boolean(note.trim()) ? (
          <div className="mt-2 flex items-start gap-2 border-l-2 border-gray-200 pl-2">
            <span aria-hidden="true" className="pt-1 text-xs text-gray-300">※</span>
            <textarea
              value={note}
              onChange={e => onNoteChange(e.target.value)}
              placeholder="이 블록에 대한 짧은 설명"
              rows={1}
              autoFocus={!note}
              onFocus={() => setNoteOpen(true)}
              className="min-h-8 max-h-24 flex-1 resize-y bg-transparent px-1 py-1 text-xs leading-relaxed text-gray-500 outline-none placeholder:text-gray-300"
            />
            <button
              type="button"
              onClick={() => {
                onNoteChange('')
                setNoteOpen(false)
              }}
              className="mt-1 text-xs text-gray-300 transition-colors hover:text-gray-500"
              aria-label="주석 삭제"
            >
              <Icon name="close" />
            </button>
          </div>
        ) : advanced && (
          <button
            type="button"
            onClick={() => setNoteOpen(true)}
            className="mt-2 text-xs text-gray-400 transition-colors hover:text-gray-600"
          >
            + 주석
          </button>
        )}
        {(advanced || Boolean(referenceUrl)) && (
          <VideoLinkInput
            value={referenceUrl}
            onChange={onReferenceUrlChange}
          />
        )}
      </div>

      <div className={`flex gap-1 px-4 pb-3 flex-wrap transition-opacity ${hover ? 'opacity-100' : 'opacity-0 [@media(hover:none)]:opacity-100'}`}>
        <button onClick={onMoveUp} disabled={isFirst} aria-label="블록 위로 이동"
          className="text-xs px-2 py-1 rounded border border-gray-300 text-gray-500 disabled:opacity-25 hover:text-gray-700 hover:border-gray-400"><Icon name="up" /></button>
        <button onClick={onMoveDown} disabled={isLast} aria-label="블록 아래로 이동"
          className="text-xs px-2 py-1 rounded border border-gray-300 text-gray-500 disabled:opacity-25 hover:text-gray-700 hover:border-gray-400"><Icon name="down" /></button>
        {advanced && (
          <button onClick={onDuplicate}
            className="text-xs px-2 py-1 rounded border border-gray-300 text-gray-500 hover:text-gray-700 hover:border-gray-400">복제</button>
        )}
        {advanced && onMergeWithPrev && (
          <button onClick={onMergeWithPrev}
            className="inline-flex items-center gap-1 text-xs px-2 py-1 rounded border border-gray-300 text-gray-500 hover:text-gray-700 hover:border-gray-400"><Icon name="up" />합치기</button>
        )}
        {advanced && onCopyMix && (
          <button type="button" onClick={handleCopyMix}
            className="inline-flex items-center gap-1 text-xs px-2 py-1 rounded border border-red-200 text-red-400 hover:text-red-600 hover:border-red-300">{mixCopied ? <><Icon name="check" />복사됨</> : '믹스 복사'}</button>
        )}
        {advanced && onPasteMix && (
          <button type="button" onClick={onPasteMix}
            className="text-xs px-2 py-1 rounded border border-red-200 text-red-400 hover:text-red-600 hover:border-red-300">{`믹스 붙여넣기 (${mixPasteCount}줄)`}</button>
        )}
        <button onClick={onDelete}
          className="inline-flex items-center gap-1 text-xs px-2 py-1 rounded border border-red-300 text-red-400 hover:text-red-600 hover:border-red-400"><Icon name="close" />삭제</button>
        <span className="flex-1" />
        <button onClick={onInsertLyric}
          className="text-xs px-2 py-1 rounded border border-gray-300 text-gray-500 hover:text-gray-700">+ 가사</button>
        <button onClick={onInsertMix}
          className="text-xs px-2 py-1 rounded border border-red-300 text-red-400 hover:text-red-600">+ 믹스</button>
        <button onClick={onInsertInterlude}
          className="text-xs px-2 py-1 rounded border border-blue-300 text-blue-400 hover:text-blue-600">+ 구간</button>
        {advanced && (
          <button onClick={onInsertPerformance}
            className="text-xs px-2 py-1 rounded border border-purple-300 text-purple-400 hover:text-purple-600">+ 퍼포먼스</button>
        )}
      </div>
    </div>
  )
}
