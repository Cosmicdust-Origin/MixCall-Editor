'use client'

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Block, Language, LyricLine, ReferenceVideo } from '@/types'
import BlockList from '@/components/editor/BlockList'
import ReferenceVideoManager from '@/components/editor/ReferenceVideoManager'
import TagInput from '@/components/editor/TagInput'
import SectionTimeShiftDialog from '@/components/editor/SectionTimeShiftDialog'
import QuickInsertBar from '@/components/editor/QuickInsertBar'
import PreviewBlockFields from '@/components/editor/PreviewBlockFields'
import CollaboratorManager from '@/components/editor/CollaboratorManager'
import { EditorModeProvider } from '@/components/editor/EditorModeContext'
import VideoEmbed from '@/components/VideoEmbed'
import SheetBlocks from '@/components/SheetBlocks'
import { SHEET_VIEW_OPTIONS, SheetView } from '@/lib/sheetSections'
import { getBlockNote } from '@/lib/blockNote'
import { EDITOR_MODE_KEY, EditorMode, documentUsesAdvanced } from '@/lib/editorMode'
import { getSheetSectionVideo } from '@/lib/video'
import { countShiftableSections, shiftSectionTimes } from '@/lib/sectionTimeShift'
import { isBlankLyricLine, PasteMode, trimBlankLyricLines } from '@/lib/lyricLines'
import { ChangeKind, useEditorHistory } from '@/lib/useEditorHistory'
import { supabase } from '@/lib/supabase'
import { useRouter } from 'next/navigation'
import type { User } from '@supabase/supabase-js'
import Icon from '@/components/Icon'

type SheetTagResponse = {
  tag: {
    name: string
  }
}

type EditorDocument = {
  artistName: string
  songTitle: string
  songLang: 'ko' | 'jp' | null
  editorLanguage: Language
  isPublic: boolean
  blocks: Block[]
  referenceVideos: ReferenceVideo[]
  tags: string[]
}

type LocalDraft = {
  version: 1
  sheetId: string | null
  savedAt: string
  revision?: number
  document: EditorDocument
}

type StoredDraft = { key: string, draft: LocalDraft }

type LanguageSwitchRequest = {
  from: Language
  to: Language
}

const DRAFT_PREFIX = 'mix-call-editor:draft:'
const PASTE_MODE_KEY = 'mix-call-editor:paste-mode'
const MODE_NOTICE_KEY = 'mix-call-editor:mode-notice-dismissed'
const UNSAVED_MESSAGE = '저장하지 않은 변경사항이 있습니다. 페이지를 나갈까요?'

// 충돌 뒤 '최신본'으로 연 탭은 주소의 latest 값(탭마다 고유)으로 초안을 따로 둔다. 다른 탭의 초안을 덮거나 지우지 않기 위해서다
const LATEST_TAB_MARK = ':latest-'
const getDraftKey = (sheetId: string | null) => {
  const latest = new URLSearchParams(window.location.search).get('latest')
  return `${DRAFT_PREFIX}${sheetId ?? 'new'}${sheetId && latest ? `${LATEST_TAB_MARK}${latest}` : ''}`
}

// 이 탭에 고유한 latest 값을 새로 준다. 새로고침해도 주소에 남아 자기 초안을 다시 찾는다
const assignLatestTabId = (sheetId: string) => {
  window.history.replaceState(null, '', `/editor?id=${encodeURIComponent(sheetId)}&latest=${crypto.randomUUID()}`)
}

// 이 탭이 복구할 수 있는 초안. 일반 주소에서는 닫힌 최신본 탭이 남긴 초안까지 모두 찾는다
const findDrafts = (sheetId: string | null, loaded: EditorDocument): StoredDraft[] => {
  const ownKey = getDraftKey(sheetId)
  const keys = ownKey.includes(LATEST_TAB_MARK)
    ? [ownKey]
    : Object.keys(localStorage).filter(key => key === ownKey || key.startsWith(ownKey + LATEST_TAB_MARK))
  return keys.flatMap(key => {
    try {
      const draft = JSON.parse(localStorage.getItem(key) ?? 'null') as LocalDraft | null
      return draft?.version === 1 && draft.document && serializeDocument(draft.document) !== serializeDocument(loaded)
        ? [{ key, draft }]
        : []
    } catch {
      localStorage.removeItem(key)
      return []
    }
  }).sort((a, b) => b.draft.savedAt.localeCompare(a.draft.savedAt))
}
const serializeDocument = (document: EditorDocument) => JSON.stringify(document)

// 블록/줄/선택지 개수가 바뀌는 변경인지 비교하기 위한 키 (텍스트 입력은 키가 같다)
const blockStructureKey = (blocks: Block[]) => blocks.map(block => {
  if (block.type === 'lyric') return `${block.id}:${block.lines.map(line => line.id).join(',')}`
  if (block.type === 'mix' || block.type === 'interlude') return `${block.id}:${block.alternatives?.length ?? 0}`
  return block.id
}).join('|')

// 서버/클라이언트 렌더 결과가 같도록 첫 빈 블록은 고정 ID를 쓴다 (data-block-id 하이드레이션 불일치 방지)
const createInitialBlocks = (): Block[] => [
  { id: 'initial-lyric-block', type: 'lyric', lines: [{ id: 'initial-lyric-line', jp: '', hira: '', ko: '' }] }
]

export default function EditorPage() {
  const router = useRouter()
  const [blocks, setBlocks] = useState<Block[]>(createInitialBlocks)
  const [language, setLanguage] = useState<Language>('jp')
  const [songTitle, setSongTitle] = useState('')
  const [artistName, setArtistName] = useState('')
  const [mode, setMode] = useState<'edit' | 'preview'>('edit')
  const [isPublic, setIsPublic] = useState(false)
  const [saving, setSaving] = useState(false)
  const [savedId, setSavedId] = useState<string | null>(null)
  const [revision, setRevision] = useState<number | null>(null)
  const [sheetRole, setSheetRole] = useState<'owner' | 'editor' | null>(null)
  const [sheetUnavailable, setSheetUnavailable] = useState(false)
  const [saveConflict, setSaveConflict] = useState(false)
  const [user, setUser] = useState<User | null>(null)
  const [songLang, setSongLang] = useState<'ko' | 'jp' | null>(null)
  const [referenceVideos, setReferenceVideos] = useState<ReferenceVideo[]>([])
  const [tags, setTags] = useState<string[]>([])
  const [baseline, setBaseline] = useState<string | null>(null)
  const [ready, setReady] = useState(false)
  const [autoSaveDraft, setAutoSaveDraft] = useState(false)
  // 복사한 가사 블록의 줄별 믹스 (미리보기를 오가도 유지)
  const [mixClipboard, setMixClipboard] = useState<(string | undefined)[] | null>(null)
  const [draftSavedAt, setDraftSavedAt] = useState<string | null>(null)
  const [pendingDrafts, setPendingDrafts] = useState<StoredDraft[]>([])
  const [languageSwitch, setLanguageSwitch] = useState<LanguageSwitchRequest | null>(null)
  const [saveMessage, setSaveMessage] = useState<string | null>(null)
  const [pasteMode, setPasteMode] = useState<PasteMode>('auto')
  // 기본/고급 UI 모드는 기기별 설정이라 문서·되돌리기와 무관하다
  const [editorMode, setEditorMode] = useState<EditorMode>('basic')
  // 저장된 모드 없이 기본 모드로 정해졌는지 (안내 배너용)
  const [autoBasic, setAutoBasic] = useState(false)
  const [noticeDismissed, setNoticeDismissed] = useState(true)
  const [timeShift, setTimeShift] = useState<{ mode: 'replaced' | 'manual'; suggested: number | null } | null>(null)

  const dirtyRef = useRef(false)
  const guardActiveRef = useRef(false)
  const allowNextPopRef = useRef(false)
  const pendingNavigationRef = useRef<(() => void) | null>(null)
  const shortcutRef = useRef<{ undo: () => void, redo: () => void } | null>(null)
  // 편집/미리보기를 오갈 때 보던 위치를 유지하기 위한 기록
  const lastBlockIdRef = useRef<string | null>(null)
  const editScrollYRef = useRef(0)
  const prevModeRef = useRef<'edit' | 'preview'>('edit')
  // 마지막으로 알려진 대표 영상 (삭제 후 추가로 교체할 때 비교용)
  const lastSectionVideoRef = useRef<ReturnType<typeof getSheetSectionVideo>>(null)

  const history = useEditorHistory<EditorDocument>()

  const editorDocument = useMemo<EditorDocument>(() => ({
    artistName,
    songTitle,
    songLang,
    editorLanguage: language,
    isPublic,
    blocks,
    referenceVideos,
    tags,
  }), [artistName, songTitle, songLang, language, isPublic, blocks, referenceVideos, tags])

  const serializedDocument = useMemo(
    () => serializeDocument(editorDocument),
    [editorDocument],
  )
  const isDirty = baseline !== null && baseline !== serializedDocument

  const applyDocument = (document: EditorDocument) => {
    setArtistName(document.artistName)
    setSongTitle(document.songTitle)
    setSongLang(document.songLang)
    setLanguage(document.editorLanguage)
    setIsPublic(document.isPublic)
    setBlocks(document.blocks)
    setReferenceVideos(document.referenceVideos)
    setTags(document.tags)
  }

  // 사용자 변경은 적용 전에 현재 문서를 기록한다.
  const track = (kind: ChangeKind) => history.checkpoint(editorDocument, kind)

  const trackBlocks = (next: Block[], kind?: ChangeKind) => {
    track(kind ?? (blockStructureKey(blocks) !== blockStructureKey(next) ? 'action' : 'typing'))
    setBlocks(next)
  }

  const changeArtistName = (value: string) => {
    track('typing')
    setArtistName(value)
  }

  const changeSongTitle = (value: string) => {
    track('typing')
    setSongTitle(value)
  }

  const changeSongLang = (value: 'ko' | 'jp' | null) => {
    track('action')
    setSongLang(value)
  }

  const togglePublic = () => {
    track('action')
    setIsPublic(current => !current)
  }

  const changeTags = (next: string[]) => {
    track('action')
    setTags(next)
  }

  const changeReferenceVideos = (next: ReferenceVideo[]) => {
    track(next.length !== referenceVideos.length ? 'action' : 'typing')
    setReferenceVideos(next)

    // 대표 영상이 다른 영상으로 바뀌면 구간 시각 이동을 제안한다
    const prevVideo = lastSectionVideoRef.current
    const nextVideo = getSheetSectionVideo(next)
    if (prevVideo && nextVideo && (prevVideo.key !== nextVideo.key || prevVideo.start !== nextVideo.start)
      && countShiftableSections(blocks).count > 0) {
      const bothZero = prevVideo.start === 0 && nextVideo.start === 0
      // TikTok 링크에는 시작 시각이 없어 차이를 계산할 수 없다
      const noStart = prevVideo.provider === 'tiktok' || nextVideo.provider === 'tiktok'
      setTimeShift({ mode: 'replaced', suggested: bothZero || noStart ? null : nextVideo.start - prevVideo.start })
    }
  }

  const applyTimeShift = (delta: number) => {
    const result = shiftSectionTimes(blocks, delta)
    trackBlocks(result.blocks, 'action')
    setTimeShift(null)
    if (result.clamped > 0) window.alert(`${result.clamped}개 구간은 0:00보다 앞이라 0:00으로 맞췄어요.`)
  }

  const handleUndo = () => {
    const prev = history.undo(editorDocument)
    if (prev) applyDocument(prev)
  }

  const handleRedo = () => {
    const next = history.redo(editorDocument)
    if (next) applyDocument(next)
  }

  // 영상이 잠깐 없는 상태(삭제 후 추가 사이)는 기억을 지우지 않는다
  useEffect(() => {
    const video = getSheetSectionVideo(referenceVideos)
    if (video) lastSectionVideoRef.current = video
  }, [referenceVideos])

  useEffect(() => {
    let cancelled = false

    const loadEditor = async () => {
      const { data: { session } } = await supabase.auth.getSession()
      if (cancelled) return

      setUser(session?.user ?? null)
      const params = new URLSearchParams(window.location.search)
      const id = params.get('id')
      if (id && params.get('latest') === 'new') assignLatestTabId(id)
      let loadedDocument: EditorDocument = {
        artistName: '',
        songTitle: '',
        songLang: null,
        editorLanguage: 'jp',
        isPublic: false,
        blocks,
        referenceVideos: [],
        tags: [],
      }

      let loadedRevision: number | undefined
      if (id && !session) setSheetUnavailable(true)
      if (id && session) {
        try {
          const response = await fetch(`/api/sheets/${encodeURIComponent(id)}?edit=1`, {
            headers: { Authorization: `Bearer ${session.access_token}` },
          })
          const data = await response.json()
          if (!response.ok) throw new Error(data.error || '콜표를 불러오지 못했습니다.')

          loadedDocument = {
            artistName: data.artistName || '',
            songTitle: data.songTitle || '',
            songLang: data.songLang || null,
            editorLanguage: data.editorLanguage || 'jp',
            isPublic: data.isPublic ?? false,
            blocks: data.blocks,
            referenceVideos: data.referenceVideos ?? [],
            tags: (data.tags ?? []).map((tag: SheetTagResponse) => tag.tag.name),
          }
          setSavedId(id)
          loadedRevision = data.revision
          setRevision(data.revision)
          setSheetRole(data.role)
        } catch (error) {
          setSheetUnavailable(true)
          setSaveMessage(error instanceof Error ? error.message : '콜표를 불러오지 못했습니다.')
        }
      }

      if (cancelled) return
      applyDocument(loadedDocument)
      history.reset()
      setBaseline(serializeDocument(loadedDocument))

      // 저장된 모드가 없으면 문서 내용으로 정한다 (자동 선택값은 저장하지 않음)
      let storedMode: string | null = null
      try {
        storedMode = localStorage.getItem(EDITOR_MODE_KEY)
      } catch {
        // 저장소를 쓸 수 없으면 문서 내용으로 판단
      }
      let nextMode: EditorMode = 'basic'
      let nextAutoBasic = false
      if (storedMode === 'basic' || storedMode === 'advanced') {
        nextMode = storedMode
      } else if (documentUsesAdvanced(loadedDocument)) {
        nextMode = 'advanced'
      } else {
        // 다른 콜표에서 고급 기능을 쓴 적이 있으면 고급 모드로 연다
        let usesAdvanced = false
        if (session) {
          try {
            const response = await fetch('/api/sheets/uses-advanced', {
              headers: { Authorization: `Bearer ${session.access_token}` },
            })
            const data = await response.json()
            usesAdvanced = response.ok && data.usesAdvanced === true
          } catch {
            // 실패하면 기본 모드
          }
        }
        if (cancelled) return
        if (usesAdvanced) {
          nextMode = 'advanced'
          try {
            localStorage.setItem(EDITOR_MODE_KEY, 'advanced')
          } catch {
            // 저장 실패는 무시
          }
        } else {
          nextAutoBasic = true
        }
      }
      setEditorMode(nextMode)
      setAutoBasic(nextAutoBasic)
      try {
        setNoticeDismissed(localStorage.getItem(MODE_NOTICE_KEY) === '1')
      } catch {
        // 저장소를 쓸 수 없으면 안내를 보여준다
        setNoticeDismissed(false)
      }

      try {
        if (!id || loadedRevision !== undefined) setPendingDrafts(findDrafts(id, loadedDocument))
      } catch {
        // 저장소를 쓸 수 없으면 초안 없이 연다
      }

      setReady(true)
    }

    void loadEditor()
    return () => { cancelled = true }
    // 초기 상태를 한 번만 서버/로컬 저장소와 맞춘다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // 붙여넣기 방식은 기기별 편의 설정이라 localStorage에만 저장한다. (hydration 불일치를 피해 마운트 후에 읽음)
  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        const stored = localStorage.getItem(PASTE_MODE_KEY)
        if (stored === 'auto' || stored === 'pairs') setPasteMode(stored)
      } catch {
        // 저장소를 쓸 수 없으면 기본값 유지
      }
    }, 0)
    return () => window.clearTimeout(timer)
  }, [])

  const changePasteMode = (next: PasteMode) => {
    setPasteMode(next)
    try {
      localStorage.setItem(PASTE_MODE_KEY, next)
    } catch {
      // 저장 실패는 무시
    }
  }

  const dismissModeNotice = () => {
    setNoticeDismissed(true)
    try {
      localStorage.setItem(MODE_NOTICE_KEY, '1')
    } catch {
      // 저장 실패는 무시
    }
  }

  const changeEditorMode = (next: EditorMode) => {
    setEditorMode(next)
    setAutoBasic(false)
    try {
      localStorage.setItem(EDITOR_MODE_KEY, next)
    } catch {
      // 저장 실패는 무시
    }
  }

  useEffect(() => {
    dirtyRef.current = isDirty
  }, [isDirty])

  useEffect(() => {
    if (!ready) return

    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      if (!dirtyRef.current) return
      event.preventDefault()
      event.returnValue = ''
    }

    const handlePopState = () => {
      if (allowNextPopRef.current) {
        allowNextPopRef.current = false
        guardActiveRef.current = false
        const pendingNavigation = pendingNavigationRef.current
        pendingNavigationRef.current = null
        pendingNavigation?.()
        return
      }

      if (!guardActiveRef.current || !dirtyRef.current) return

      if (window.confirm(UNSAVED_MESSAGE)) {
        guardActiveRef.current = false
        allowNextPopRef.current = true
        window.history.back()
      } else {
        window.history.pushState({ ...window.history.state, mixEditorGuard: true }, '', window.location.href)
      }
    }

    window.addEventListener('beforeunload', handleBeforeUnload)
    window.addEventListener('popstate', handlePopState)
    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload)
      window.removeEventListener('popstate', handlePopState)
    }
  }, [ready])

  useEffect(() => {
    if (!ready) return

    if (isDirty && !guardActiveRef.current) {
      window.history.pushState({ ...window.history.state, mixEditorGuard: true }, '', window.location.href)
      guardActiveRef.current = true
      return
    }

    if (!isDirty && guardActiveRef.current) {
      allowNextPopRef.current = true
      window.history.back()
    }
  }, [isDirty, ready])

  // 마지막으로 포커스하거나 누른 블록을 기억한다.
  useEffect(() => {
    const remember = (event: Event) => {
      const target = event.target
      if (!(target instanceof Element) || !target.closest('main[data-quick-insert-scope]')) return
      lastBlockIdRef.current = target.closest('[data-block-id]')?.getAttribute('data-block-id') ?? lastBlockIdRef.current
    }
    document.addEventListener('focusin', remember)
    document.addEventListener('pointerdown', remember)
    return () => {
      document.removeEventListener('focusin', remember)
      document.removeEventListener('pointerdown', remember)
    }
  }, [])

  // 모드가 바뀐 뒤 기억한 블록을 화면 가운데로, 없으면 편집 모드는 저장해 둔 스크롤 위치로 돌아간다.
  useEffect(() => {
    if (prevModeRef.current === mode) return
    prevModeRef.current = mode
    const frame = requestAnimationFrame(() => {
      const id = lastBlockIdRef.current
      const el = id
        ? document.querySelector(`main[data-quick-insert-scope] [data-block-id="${CSS.escape(id)}"]`)
        : null
      if (el) el.scrollIntoView({ block: 'center' })
      else if (mode === 'edit') window.scrollTo(0, editScrollYRef.current)
    })
    return () => cancelAnimationFrame(frame)
  }, [mode])

  const changeMode = (next: 'edit' | 'preview') => {
    if (mode === 'edit' && next === 'preview') editScrollYRef.current = window.scrollY
    setMode(next)
  }

  // 단축키 핸들러가 항상 최신 문서를 쓰도록 매 렌더 후 갱신한다.
  useEffect(() => {
    shortcutRef.current = { undo: handleUndo, redo: handleRedo }
  })

  useEffect(() => {
    if (!ready) return

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.isComposing || !(event.ctrlKey || event.metaKey)) return
      const shortcut = shortcutRef.current
      if (!shortcut) return

      // 입력 칸 안에서는 브라우저 기본 되돌리기를 유지한다
      const target = event.target as HTMLElement | null
      if (target && (['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) || target.isContentEditable)) return

      const key = event.key.toLowerCase()
      if (key === 'z' && !event.shiftKey) {
        event.preventDefault()
        shortcut.undo()
      } else if ((key === 'z' && event.shiftKey) || (key === 'y' && event.ctrlKey)) {
        event.preventDefault()
        shortcut.redo()
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [ready])

  useEffect(() => {
    if (!ready || sheetUnavailable || !autoSaveDraft || !isDirty) return

    const timer = window.setTimeout(() => {
      const draft: LocalDraft = {
        version: 1,
        sheetId: savedId,
        savedAt: new Date().toISOString(),
        revision: revision ?? undefined,
        document: editorDocument,
      }
      localStorage.setItem(getDraftKey(savedId), JSON.stringify(draft))
      setDraftSavedAt(draft.savedAt)
    }, 1200)

    return () => window.clearTimeout(timer)
  }, [autoSaveDraft, editorDocument, isDirty, ready, revision, savedId, sheetUnavailable])

  const navigateTo = (href: string) => {
    if (dirtyRef.current && !window.confirm(UNSAVED_MESSAGE)) return

    const navigate = () => router.push(href)
    if (guardActiveRef.current) {
      pendingNavigationRef.current = navigate
      allowNextPopRef.current = true
      window.history.back()
    } else {
      navigate()
    }
  }

  const toggleAutoSaveDraft = (enabled: boolean) => {
    setAutoSaveDraft(enabled)
    setDraftSavedAt(null)
    if (!enabled) localStorage.removeItem(getDraftKey(savedId))
  }

  const restoreDraft = ({ key, draft }: StoredDraft) => {
    if (savedId && key !== getDraftKey(savedId)) {
      // 최신본 탭이 남긴 초안은 이 탭의 새 이름으로 옮긴다. 그 탭이 아직 열려 있어도 서로 덮지 않는다
      assignLatestTabId(savedId)
      try {
        localStorage.setItem(getDraftKey(savedId), JSON.stringify(draft))
        localStorage.removeItem(key)
      } catch {
        // 옮기지 못하면 원래 이름으로 남겨 둔다
      }
    }
    applyDocument(sheetRole === 'editor' ? { ...draft.document, isPublic } : draft.document)
    if (savedId && revision !== draft.revision) {
      setRevision(draft.revision ?? null)
      setSaveConflict(true)
      setSaveMessage('임시저장 이후 서버의 버전이 달라졌습니다. 최신본과 수정 내용을 비교해 주세요.')
    }
    history.reset()
    setAutoSaveDraft(true)
    setDraftSavedAt(draft.savedAt)
    setPendingDrafts([])
  }

  const discardDraft = (key: string) => {
    localStorage.removeItem(key)
    setPendingDrafts(drafts => drafts.filter(item => item.key !== key))
  }

  const requestLanguageSwitch = (target: Language) => {
    if (target === language) return
    const hasLyricContent = blocks.some(block => (
      block.type === 'lyric'
      && block.lines.some(line => line.jp?.trim() || line.hira?.trim() || line.ko?.trim())
    ))

    if (!hasLyricContent) {
      track('action')
      setLanguage(target)
      return
    }

    setLanguageSwitch({ from: language, to: target })
  }

  const switchKoreanToJapanese = (destination: 'jp' | 'ko') => {
    track('action')
    if (destination === 'jp') {
      setBlocks(currentBlocks => currentBlocks.map(block => {
        if (block.type !== 'lyric') return block
        return {
          ...block,
          lines: block.lines.map(line => {
            if (!line.ko?.trim() || line.jp?.trim()) return line
            return { ...line, jp: line.ko, ko: '' }
          }),
        }
      }))
    }
    setLanguage('jp')
    setLanguageSwitch(null)
  }

  const switchJapaneseToKorean = (mode: 'original' | 'merge') => {
    track('action')
    setBlocks(currentBlocks => currentBlocks.map(block => {
      if (block.type !== 'lyric') return block

      if (mode === 'original') {
        return {
          ...block,
          lines: block.lines.map(line => ({
            ...line,
            jp: '',
            hira: '',
            ko: line.jp?.trim() ? line.jp : line.ko?.trim() ? line.ko : line.hira ?? '',
          })),
        }
      }

      return {
        ...block,
        lines: block.lines.flatMap(line => {
          const values = [line.jp, line.hira, line.ko].filter(
            (value): value is string => Boolean(value?.trim()),
          )
          if (values.length === 0) return [{ ...line, jp: '', hira: '', ko: '' }]

          // 믹스는 마지막 줄(발음 아래)에 붙여 유지한다
          return values.map<LyricLine>((value, index) => ({
            id: index === 0 ? line.id : crypto.randomUUID(),
            jp: '',
            hira: '',
            ko: value,
            ...(line.mix !== undefined && index === values.length - 1 && { mix: line.mix }),
          }))
        }),
      }
    }))
    setLanguage('ko')
    setLanguageSwitch(null)
  }

  const addBlock = (type: Block['type']) => {
    const newBlock: Block = type === 'lyric'
      ? { id: crypto.randomUUID(), type: 'lyric', lines: [{ id: crypto.randomUUID(), jp: '', hira: '', ko: '' }] }
      : type === 'mix'
      ? { id: crypto.randomUUID(), type: 'mix', text: '' }
      : type === 'interlude'
      ? { id: crypto.randomUUID(), type: 'interlude', label: '간주', text: '' }
      : { id: crypto.randomUUID(), type: 'performance', performanceType: '오타게' }
    track('action')
    setBlocks(p => [...p, newBlock])
  }

  const handleSave = async () => {
    if (!ready || sheetUnavailable || saving || saveConflict) return
    if (!user) { navigateTo('/login'); return }
    setSaving(true)
    setSaveMessage(null)
    try {
      const { data: { session } } = await supabase.auth.getSession()
      const token = session?.access_token
      if (!token) throw new Error('로그인이 만료되었습니다. 다시 로그인해 주세요.')

      let response: Response
      if (savedId) {
        response = await fetch(`/api/sheets/${savedId}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
          body: JSON.stringify({ ...editorDocument, revision }),
        })
      } else {
        response = await fetch('/api/sheets', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
          body: JSON.stringify(editorDocument),
        })
      }

      const data = await response.json()
      if (response.status === 409) {
        setSaveConflict(true)
        setSaveMessage(data.error)
        return
      }
      if (!response.ok) throw new Error(data.error || '저장에 실패했습니다.')

      const previousDraftKey = getDraftKey(savedId)
      const nextSavedId = savedId ?? data.id
      if (!nextSavedId) throw new Error('저장된 콜표 ID를 확인하지 못했습니다.')

      setSavedId(nextSavedId)
      setRevision(data.revision)
      if (!savedId) setSheetRole('owner')
      setBaseline(serializedDocument)
      localStorage.removeItem(previousDraftKey)
      localStorage.removeItem(getDraftKey(nextSavedId))
      setDraftSavedAt(null)
      setSaveMessage('저장되었습니다.')
      // 뒤로 가기로 콜표나 목록에 돌아갔을 때 고치기 전 화면이 나오지 않게 한다
      router.refresh()
    } catch (error) {
      console.error(error)
      setSaveMessage(error instanceof Error ? error.message : '저장에 실패했습니다.')
    } finally {
      setSaving(false)
    }
  }

  const canInvite = Boolean(user && savedId && !sheetUnavailable && sheetRole === 'owner')

  return (
    <div className="min-h-screen bg-gray-50 text-gray-900">
      {pendingDrafts.length > 0 && (
        <div className="fixed inset-0 z-[100] bg-black/40 px-4 flex items-center justify-center" role="dialog" aria-modal="true" aria-labelledby="draft-dialog-title">
          <div className="w-full max-w-md max-h-[85dvh] overflow-y-auto overscroll-contain rounded-2xl bg-white p-5 floating-surface">
            <h2 id="draft-dialog-title" className="font-bold text-gray-900">
              임시저장된 수정본이 {pendingDrafts.length > 1 ? `${pendingDrafts.length}개 ` : ''}있습니다
            </h2>
            <p className="text-sm text-gray-500 mt-2 leading-relaxed">
              {pendingDrafts.length > 1
                ? '복구할 수정본을 골라 주세요. 고르지 않은 수정본은 이 기기에 그대로 남습니다. '
                : `${new Date(pendingDrafts[0].draft.savedAt).toLocaleString('ko-KR')}에 이 기기에 저장한 수정본을 복구할까요? `}
              서버의 콜표는 아직 변경되지 않았습니다.
            </p>
            {pendingDrafts.map(item => (
              <div key={item.key} className={pendingDrafts.length > 1 ? 'mt-3 border-t border-gray-200 pt-3' : 'mt-5'}>
                {pendingDrafts.length > 1 && (
                  <div className="mb-2 min-w-0 break-words text-sm">
                    <p className="font-medium text-gray-900">{item.draft.document.songTitle || '제목 없음'}</p>
                    <p className="text-xs text-gray-600">
                      {new Date(item.draft.savedAt).toLocaleString('ko-KR')}{item.key.includes(LATEST_TAB_MARK) && ', 최신본 탭에서 저장'}
                    </p>
                  </div>
                )}
                <div className="flex gap-2 justify-end">
                  <button
                    type="button"
                    onClick={() => discardDraft(item.key)}
                    className="text-sm px-4 py-2 rounded-lg border border-gray-200 text-gray-500 hover:bg-gray-50"
                  >
                    임시본 삭제
                  </button>
                  <button
                    type="button"
                    onClick={() => restoreDraft(item)}
                    className="text-sm px-4 py-2 rounded-lg bg-gray-900 text-white hover:bg-gray-700"
                  >
                    복구
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {timeShift && (
        <SectionTimeShiftDialog
          mode={timeShift.mode}
          suggested={timeShift.suggested}
          count={countShiftableSections(blocks).count}
          fromLabel={countShiftableSections(blocks).fromLabel}
          onApply={applyTimeShift}
          onClose={() => setTimeShift(null)}
        />
      )}

      {languageSwitch && (
        <div className="fixed inset-0 z-[90] bg-black/40 px-4 flex items-center justify-center" role="dialog" aria-modal="true" aria-labelledby="language-dialog-title">
          <div className="w-full max-w-md rounded-2xl bg-white p-5 floating-surface max-h-[calc(100dvh-2rem)] overflow-y-auto overscroll-contain">
            <h2 id="language-dialog-title" className="font-bold text-gray-900">
              {languageSwitch.from === 'ko' ? '한국어 내용을 어디에 넣을까요?' : '일본어 가사와 발음을 어떻게 합칠까요?'}
            </h2>
            {languageSwitch.from === 'ko' ? (
              <>
                <p className="text-sm text-gray-500 mt-2 leading-relaxed">
                  일본어 편집은 위쪽 가사와 아래쪽 한국어 발음 두 칸을 사용합니다.
                  이미 양쪽에 내용이 있는 줄은 덮어쓰지 않고 그대로 유지합니다.
                </p>
                <div className="flex flex-col gap-2 mt-4">
                  <button
                    type="button"
                    onClick={() => switchKoreanToJapanese('jp')}
                    className="text-left rounded-xl border border-gray-200 p-3 hover:border-gray-400 hover:bg-gray-50"
                  >
                    <span className="block text-sm font-bold text-gray-800">위쪽 일본어 가사 칸으로 옮기기</span>
                    <span className="block text-xs text-gray-400 mt-1">한국어 곡 가사를 주 가사 또는 믹스 타이밍 표시에 사용할 때</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => switchKoreanToJapanese('ko')}
                    className="text-left rounded-xl border border-gray-200 p-3 hover:border-gray-400 hover:bg-gray-50"
                  >
                    <span className="block text-sm font-bold text-gray-800">아래쪽 한국어 발음 칸에 유지</span>
                    <span className="block text-xs text-gray-400 mt-1">내용을 옮기지 않고 현재 한국어 칸에 그대로 둘 때</span>
                  </button>
                </div>
              </>
            ) : (
              <>
                <p className="text-sm text-gray-500 mt-2 leading-relaxed">
                  한국어 편집은 한 줄만 사용합니다. 빈 값은 자동으로 건너뛰며, 선택하기 전에는 기존 내용을 변경하지 않습니다.
                </p>
                <div className="flex flex-col gap-2 mt-4">
                  <button
                    type="button"
                    onClick={() => switchJapaneseToKorean('original')}
                    className="text-left rounded-xl border border-gray-200 p-3 hover:border-gray-400 hover:bg-gray-50"
                  >
                    <span className="block text-sm font-bold text-gray-800">발음 줄을 버리고 원문만 사용</span>
                    <span className="block text-xs text-red-400 mt-1">한국어 발음과 히라가나 내용은 제거됩니다.</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => switchJapaneseToKorean('merge')}
                    className="text-left rounded-xl border border-gray-200 p-3 hover:border-gray-400 hover:bg-gray-50"
                  >
                    <span className="block text-sm font-bold text-gray-800">원문과 발음을 각각 가사줄로 합치기</span>
                    <span className="block text-xs text-gray-400 mt-1">원문, 히라가나, 한국어 발음을 작성된 순서대로 별도 줄로 보존합니다.</span>
                  </button>
                </div>
              </>
            )}
            <button
              type="button"
              onClick={() => setLanguageSwitch(null)}
              className="mt-4 text-sm px-4 py-2 rounded-lg border border-gray-200 text-gray-500 hover:bg-gray-50 w-full"
            >
              취소
            </button>
          </div>
        </div>
      )}

      <header className="sticky top-0 z-50 bg-white border-b border-gray-200 px-4 py-3">
        <div className="mx-auto max-w-160">
        {/* 1행: 로고 + 저장/로그인 */}
        <div className="flex items-center justify-between gap-2">
          {/* 좁은 휴대폰에서는 오른쪽 버튼이 화면 밖으로 밀리지 않게 로고를 줄인다 */}
          <button type="button" aria-label="믹스콜 에디터" onClick={() => navigateTo('/')} className="text-red-500 font-black text-base sm:text-lg shrink-0 inline-flex items-center gap-1"><Icon name="megaphone" /><span className={canInvite ? 'max-[359px]:hidden' : 'max-[339px]:hidden'}>믹스콜<span className={canInvite ? 'max-[419px]:hidden' : 'max-[379px]:hidden'}> 에디터</span></span></button>
          <div className="flex items-center gap-1.5 sm:gap-2 ml-auto">
            {canInvite && savedId && (
              <CollaboratorManager key={savedId} sheetId={savedId} sheetTitle={songTitle}
                className="text-xs px-2 py-1.5 rounded-lg border border-gray-200 text-gray-600 hover:text-gray-900 transition-colors shrink-0 inline-flex items-center justify-center min-h-[30px]" />
            )}
            {user && !sheetUnavailable && sheetRole !== 'editor' && (
              <button
                onClick={togglePublic}
                className={`text-xs px-2 sm:px-3 py-1.5 rounded-lg border transition-colors shrink-0 inline-flex items-center gap-1 ${isPublic ? 'bg-green-50 border-green-200 text-green-600' : 'border-gray-200 text-gray-400'}`}>
                {isPublic ? <><Icon name="globe" />공개</> : <><Icon name="lock" />비공개</>}
              </button>
            )}
            {user ? (
              <button
                onClick={handleSave}
                disabled={saving || !ready || sheetUnavailable || saveConflict}
                className="text-xs px-2 sm:px-4 py-1.5 rounded-lg bg-gray-900 text-white hover:bg-gray-700 disabled:opacity-30 transition-colors shrink-0 inline-flex items-center justify-center gap-1">
                {saving ? '저장 중…' : savedId ? <><Icon name="check" />업데이트</> : '저장'}
              </button>
            ) : (
              <button
                onClick={() => navigateTo('/login')}
                className="text-xs px-2 sm:px-4 py-1.5 rounded-lg bg-gray-900 text-white hover:bg-gray-700 transition-colors shrink-0 inline-flex items-center gap-1">
                <Icon name="key" />로그인 후 저장
              </button>
            )}
            {user ? (
              <button onClick={() => navigateTo('/my')}
                className="text-xs px-2 sm:px-3 py-1.5 rounded-lg border border-gray-200 text-gray-500 hover:text-gray-700 shrink-0">
                내 콜표</button>
            ) : (
              <button onClick={() => navigateTo('/login')}
                className="text-xs px-2 sm:px-3 py-1.5 rounded-lg border border-gray-200 text-gray-500 hover:text-gray-700 shrink-0">
                로그인</button>
            )}
          </div>
        </div>

        {/* 2행: 아티스트명 + 곡 제목 */}
        <div className="flex gap-2 mt-2">
          <input
            value={artistName}
            onChange={e => changeArtistName(e.target.value)}
            placeholder="아티스트명"
            className="field-focus flex-1 min-w-0 rounded-lg bg-white border border-gray-300 text-sm text-gray-700 px-2 py-1 focus:border-gray-500"
          />
          <input
            value={songTitle}
            onChange={e => changeSongTitle(e.target.value)}
            placeholder="곡 제목"
            className="field-focus flex-1 min-w-0 rounded-lg bg-white border border-gray-300 text-sm text-gray-700 px-2 py-1 focus:border-gray-500"
          />
        </div>

        {/* 3행: 언어 토글 + 곡 언어 + 편집/미리보기 토글 */}
        <div className="flex gap-2 mt-2 flex-wrap">
          <div className="flex rounded-lg border border-gray-200 overflow-hidden shrink-0">
            <button onClick={() => requestLanguageSwitch('jp')}
              className={`text-xs px-3 py-1.5 transition-colors whitespace-nowrap ${language === 'jp' ? 'bg-gray-800 text-white' : 'text-gray-500 hover:text-gray-700 hover:bg-gray-50'}`}>
              일본어</button>
            <button onClick={() => requestLanguageSwitch('ko')}
              className={`text-xs px-3 py-1.5 transition-colors whitespace-nowrap ${language === 'ko' ? 'bg-gray-800 text-white' : 'text-gray-500 hover:text-gray-700 hover:bg-gray-50'}`}>
              한국어</button>
          </div>

          <div className="flex rounded-lg border border-gray-200 overflow-hidden shrink-0">
            <button onClick={() => changeSongLang('jp')}
              className={`text-xs px-3 py-1.5 transition-colors whitespace-nowrap ${songLang === 'jp' ? 'bg-red-100 text-red-500' : 'text-gray-500 hover:bg-gray-50'}`}>
              일본 곡</button>
            <button onClick={() => changeSongLang('ko')}
              className={`text-xs px-3 py-1.5 transition-colors whitespace-nowrap ${songLang === 'ko' ? 'bg-blue-100 text-blue-600' : 'text-gray-500 hover:bg-gray-50'}`}>
              한국 곡</button>
            <button onClick={() => changeSongLang(null)}
              className={`text-xs px-3 py-1.5 transition-colors whitespace-nowrap ${songLang === null ? 'bg-gray-200 text-gray-600' : 'text-gray-500 hover:bg-gray-50'}`}>
              미분류</button>
          </div>

          <div className="flex rounded-lg border border-gray-200 overflow-hidden shrink-0">
            <button onClick={() => changeMode('edit')}
              className={`text-xs px-3 py-1.5 transition-colors whitespace-nowrap inline-flex items-center gap-1 ${mode === 'edit' ? 'bg-gray-800 text-white' : 'text-gray-500 hover:text-gray-700 hover:bg-gray-50'}`}>
              <Icon name="pencil" />편집</button>
            <button onClick={() => changeMode('preview')}
              className={`text-xs px-3 py-1.5 transition-colors whitespace-nowrap inline-flex items-center gap-1 ${mode === 'preview' ? 'bg-gray-800 text-white' : 'text-gray-500 hover:text-gray-700 hover:bg-gray-50'}`}>
              <Icon name="eye" />미리보기</button>
          </div>

          <div className="flex rounded-lg border border-gray-200 overflow-hidden shrink-0">
            <button type="button" aria-pressed={editorMode === 'basic'} onClick={() => changeEditorMode('basic')}
              className={`text-xs px-3 py-1.5 transition-colors whitespace-nowrap ${editorMode === 'basic' ? 'bg-gray-800 text-white' : 'text-gray-500 hover:text-gray-700 hover:bg-gray-50'}`}>
              기본</button>
            <button type="button" aria-pressed={editorMode === 'advanced'} onClick={() => changeEditorMode('advanced')}
              className={`text-xs px-3 py-1.5 transition-colors whitespace-nowrap ${editorMode === 'advanced' ? 'bg-gray-800 text-white' : 'text-gray-500 hover:text-gray-700 hover:bg-gray-50'}`}>
              고급</button>
          </div>
        </div>

        <div className="flex items-center gap-3 mt-2 min-h-5 flex-wrap">
          <div className="flex gap-1">
              <button
                type="button"
                onClick={handleUndo}
                onPointerDown={event => event.preventDefault()}
                onMouseDown={event => event.preventDefault()}
                disabled={!history.canUndo}
                aria-label="되돌리기"
                title="되돌리기 (Ctrl+Z)"
                className="text-sm leading-none px-2 py-1 rounded-lg border border-gray-200 text-gray-600 hover:bg-gray-50 disabled:opacity-30"
              >
                <Icon name="undo" />
              </button>
              <button
                type="button"
                onClick={handleRedo}
                onPointerDown={event => event.preventDefault()}
                onMouseDown={event => event.preventDefault()}
                disabled={!history.canRedo}
                aria-label="다시 실행"
                title="다시 실행 (Ctrl+Shift+Z)"
                className="text-sm leading-none px-2 py-1 rounded-lg border border-gray-200 text-gray-600 hover:bg-gray-50 disabled:opacity-30"
              >
                <Icon name="redo" />
              </button>
          </div>
          <label className="flex items-center gap-1.5 text-xs text-gray-500 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={autoSaveDraft}
              onChange={event => toggleAutoSaveDraft(event.target.checked)}
              className="accent-gray-800"
            />
            이 기기에 임시 자동저장
          </label>
          {isDirty && <span className="text-xs text-orange-500 inline-flex items-center gap-1"><Icon name="dot" className="w-2 h-2" />저장하지 않은 변경사항</span>}
          {!isDirty && baseline && <span className={`text-xs text-gray-300 ${savedId && isPublic ? 'hidden sm:inline' : ''}`}>저장된 상태</span>}
          {/* 비공개 콜표는 공개 화면이 없어서 저장된 상태가 공개일 때만 보여준다. 좁은 화면에서는 '저장된 상태' 자리에 넣는다 */}
          {savedId && !isDirty && isPublic && (
            <button type="button" onClick={() => navigateTo(`/sheet/${savedId}`)}
              className="inline-flex items-center gap-1 text-xs px-2 py-1 rounded-lg border border-gray-200 text-gray-600 hover:bg-gray-50">
              <Icon name="eye" />콜표 보기
            </button>
          )}
          {draftSavedAt && (
            <span className="text-xs text-blue-400">
              임시저장 {new Date(draftSavedAt).toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' })}
            </span>
          )}
          {saveMessage && (
            <span className={`text-xs ${saveMessage === '저장되었습니다.' ? 'text-green-500' : 'text-red-500'}`}>
              {saveMessage}
            </span>
          )}
          {saveConflict && savedId && (
            <a href={`/editor?id=${encodeURIComponent(savedId)}&latest=new`} target="_blank" rel="noopener noreferrer"
              className="text-xs font-medium text-blue-700 underline">최신본 새 탭에서 열기</a>
          )}
        </div>

        {editorMode === 'advanced' && <QuickInsertBar />}
        </div>
      </header>

      <main data-quick-insert-scope className="max-w-2xl mx-auto px-4 py-6">
        {mode === 'edit' && editorMode === 'basic' && autoBasic && !noticeDismissed && (
          <div className="mb-3 flex items-start gap-2 rounded-xl border border-blue-100 bg-blue-50 px-3 py-2 text-xs text-blue-700">
            <p className="flex-1">
              기본 모드로 열렸어요. 가사줄 믹스, 구간 시간 같은 기능은 <button type="button" onClick={() => changeEditorMode('advanced')} className="underline font-medium">고급 모드</button>에서 쓸 수 있습니다.
            </p>
            <button type="button" aria-label="안내 닫기" onClick={dismissModeNotice} className="shrink-0 text-blue-400 hover:text-blue-600"><Icon name="close" /></button>
          </div>
        )}
        {mode === 'edit' ? (
          <EditorModeProvider value={editorMode === 'advanced'}>
            {/* 곡 메타 카드: 참고영상 + 태그 */}
            <div className="mb-4 p-3 bg-white rounded-xl border border-gray-200 flex flex-col gap-3">
              <ReferenceVideoManager
                videos={referenceVideos}
                onChange={changeReferenceVideos}
              />
              {editorMode === 'advanced' && countShiftableSections(blocks).count > 0 && (
                <button
                  type="button"
                  onClick={() => setTimeShift({ mode: 'manual', suggested: null })}
                  className="self-start text-xs text-gray-500 hover:text-gray-700 inline-flex items-center gap-1"
                >
                  <Icon name="timer" />구간 시각 일괄 이동
                </button>
              )}
              <div className="border-t border-gray-100" />
              <TagInput tags={tags} onChange={changeTags} />
            </div>

            {editorMode === 'advanced' && language === 'jp' && (
              <div className="mb-3 flex flex-col gap-1.5">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-xs font-medium text-gray-500 shrink-0">가사 붙여넣기</span>
                  <div className="flex rounded-lg border border-gray-200 overflow-hidden shrink-0">
                    <button type="button" aria-pressed={pasteMode === 'auto'} onClick={() => changePasteMode('auto')}
                      className={`text-xs px-3 py-1.5 transition-colors whitespace-nowrap ${pasteMode === 'auto' ? 'bg-gray-800 text-white' : 'text-gray-500 hover:text-gray-700 hover:bg-gray-50'}`}>
                      자동 판별</button>
                    <button type="button" aria-pressed={pasteMode === 'pairs'} onClick={() => changePasteMode('pairs')}
                      className={`text-xs px-3 py-1.5 transition-colors whitespace-nowrap ${pasteMode === 'pairs' ? 'bg-gray-800 text-white' : 'text-gray-500 hover:text-gray-700 hover:bg-gray-50'}`}>
                      2줄씩 (원문, 발음)</button>
                  </div>
                </div>
                <p className="text-xs text-gray-400">
                  {pasteMode === 'auto'
                    ? '일본어 줄 다음의 한글 줄을 발음으로 자동 연결'
                    : '홀수 줄은 원문, 짝수 줄은 발음 (빈 줄 기준으로 끊어서)'}
                </p>
              </div>
            )}

            <BlockList blocks={blocks} language={language} pasteMode={editorMode === 'advanced' ? pasteMode : 'auto'} mixClipboard={mixClipboard} onCopyMix={setMixClipboard} onChange={trackBlocks} />
            <div className="flex gap-2 mt-4 justify-center flex-wrap">
              <button onClick={() => addBlock('lyric')}
                className="touch-command text-sm px-4 py-2 rounded-lg border border-dashed border-gray-300 text-gray-600 hover:border-gray-400 transition-colors">
                + 가사 블록</button>
              <button onClick={() => addBlock('mix')}
                className="touch-command text-sm px-4 py-2 rounded-lg border border-dashed border-red-200 text-red-600 hover:border-red-400 transition-colors">
                + 믹스 블록</button>
              <button onClick={() => addBlock('interlude')}
                className="touch-command text-sm px-4 py-2 rounded-lg border border-dashed border-blue-200 text-blue-600 hover:border-blue-400 transition-colors">
                + 구간</button>
              {editorMode === 'advanced' && (
                <button onClick={() => addBlock('performance')}
                  className="touch-command text-sm px-4 py-2 rounded-lg border border-dashed border-purple-200 text-purple-600 hover:border-purple-400 transition-colors">
                  + 퍼포먼스</button>
              )}
            </div>
            {editorMode === 'basic' && (
              <p className="text-xs text-gray-400 text-center mt-3">
                가사줄 믹스, 구간 시간과 설명, 블록 복제와 합치기 같은 기능은 <button type="button" onClick={() => changeEditorMode('advanced')} className="underline hover:text-gray-600">고급 모드</button>에서 쓸 수 있습니다.
              </p>
            )}
          </EditorModeProvider>
        ) : (
          <Preview blocks={blocks} artistName={artistName} songTitle={songTitle} language={language} referenceVideos={referenceVideos} tags={tags} onBackToEdit={() => changeMode('edit')}
            onBlockChange={updated => trackBlocks(blocks.map(block => block.id === updated.id ? updated : block), 'typing')} />
        )}
      </main>
    </div>
  )
}

function Preview({ blocks, artistName, songTitle, language, referenceVideos, tags, onBlockChange, onBackToEdit }: {
  blocks: Block[], artistName: string, songTitle: string, language: Language, referenceVideos: ReferenceVideo[], tags: string[]
  onBlockChange: (block: Block) => void
  onBackToEdit: () => void
}) {
  const [copied, setCopied] = useState(false)
  const [view, setView] = useState<SheetView>('full')
  const [editingBlockId, setEditingBlockId] = useState<string | null>(null)
  const [phonePreview, setPhonePreview] = useState(false)
  const contentRef = useRef<HTMLDivElement>(null)
  // 편집칸이 열리고 닫히며 높이가 바뀌어도 누른 줄이 화면 같은 자리에 있게 한다
  const anchorRef = useRef<{ blockId: string; lineId?: string; top: number } | null>(null)

  useLayoutEffect(() => {
    const anchor = anchorRef.current
    anchorRef.current = null
    const block = anchor && contentRef.current?.querySelector(`[data-block-id="${CSS.escape(anchor.blockId)}"]`)
    if (!block) return
    const line = anchor.lineId && block.querySelector(`[data-line-id="${CSS.escape(anchor.lineId)}"]`)
    window.scrollBy({ top: (line || block).getBoundingClientRect().top - anchor.top, behavior: 'instant' })
    block.querySelector<HTMLElement>('[data-edit-toggle]')?.focus({ preventScroll: true })
  }, [editingBlockId])

  const isEmpty = !blocks.some(block => {
    if (block.note?.trim() || block.referenceUrl) return true
    if (block.type === 'lyric') return block.lines.some(line => !isBlankLyricLine(line))
    if (block.type === 'mix') return block.text.trim() || block.alternatives?.some(alt => alt.text.trim())
    return true
  })

  const handleCopy = () => {
    const text = blocks.map(b => {
      let content = ''
      if (b.type === 'lyric') content = trimBlankLyricLines(b.lines).map(l => {
        if (language === 'ko') return [l.ko, l.mix].filter(Boolean).join('\n')
        return [l.jp, l.hira, l.ko, l.mix].filter(Boolean).join('\n')
      }).join('\n')
      if (b.type === 'mix') {
        content = [
          b.text,
          ...(b.alternatives ?? []).map(alternative => `또는\n${alternative.text}`),
        ].filter(Boolean).join('\n')
      }
      if (b.type === 'interlude') {
        content = [
          `[${b.label}]${b.comment?.trim() ? ` ${b.comment.trim()}` : ''}`,
          b.text,
          ...(b.alternatives ?? []).map(alternative => `또는\n${alternative.text}`),
        ].filter(Boolean).join('\n')
      }
      if (b.type === 'performance') {
        content = `[${b.performanceType === '기타' && b.customLabel ? b.customLabel : b.performanceType}]`
      }
      const note = getBlockNote(b).trim()
      return [content, note ? `※ ${note}` : ''].filter(Boolean).join('\n')
    }).filter(content => content.trim()).join('\n\n')
    navigator.clipboard.writeText(text).then(() => {
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    })
  }

  return (
    <div>
      <div className="flex justify-between items-center mb-4">
        {(artistName || songTitle) && (
          <div>
            {artistName && <p className="text-gray-400 text-sm">{artistName}</p>}
            {songTitle && <h2 className="text-gray-900 font-bold text-xl">{songTitle}</h2>}
          </div>
        )}
        <button onClick={handleCopy}
          className="ml-auto inline-flex items-center gap-1 text-sm px-3 py-1.5 rounded-lg border border-gray-200 text-gray-500 hover:text-gray-700 transition-colors">
          {copied ? <><Icon name="check" />복사됨</> : <><Icon name="clipboard" />텍스트 복사</>}</button>
      </div>

      <div className="mb-2 flex justify-end">
        <button type="button" aria-pressed={phonePreview}
          className={`rounded-lg border px-3 py-1.5 text-xs ${phonePreview ? 'border-gray-900 bg-gray-900 text-white' : 'border-gray-200 bg-white text-gray-600'}`}
          onClick={() => { setPhonePreview(!phonePreview); setEditingBlockId(null) }}>
          휴대폰 모드
        </button>
      </div>
      <div data-phone-preview={phonePreview ? '' : undefined} className={phonePreview ? 'mx-auto w-full max-w-[390px] px-4' : undefined}>
      {tags.length > 0 && (
        <div className="flex flex-wrap gap-1.5 mb-4">
          {tags.map(tag => (
            <span key={tag} className="text-xs px-2 py-0.5 rounded-full bg-gray-100 text-gray-500 border border-gray-200">
              #{tag}
            </span>
          ))}
        </div>
      )}

      {referenceVideos.length > 0 && (
        <div className="mb-4 bg-white rounded-[25px] border border-gray-100 p-4 space-y-4">
          <p className="flex items-center gap-1 text-xs font-medium text-gray-400"><Icon name="film" />참고영상</p>
          {referenceVideos.map((v, i) => (
            <VideoEmbed key={i} url={v.url} label={v.label} compact={false} />
          ))}
        </div>
      )}

      <div className="flex justify-end mb-2">
        <div className="flex flex-wrap rounded-lg border border-gray-200 overflow-hidden bg-white">
          {SHEET_VIEW_OPTIONS.map(opt => (
            <button
              key={opt.view}
              type="button"
              onClick={() => {
                setView(opt.view)
                if (opt.view !== 'full') setEditingBlockId(null)
              }}
              aria-pressed={view === opt.view}
              className={`text-xs px-2.5 sheet-wide:px-3 py-1.5 transition-colors whitespace-nowrap ${
                view === opt.view ? 'bg-gray-800 text-white' : 'text-gray-500 hover:text-gray-700 hover:bg-gray-50'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      <div ref={contentRef} className="bg-white rounded-xl px-3 py-5 sheet-wide:p-6 border border-gray-100 font-sans break-words">
        {(artistName || songTitle) && (
          <div className="mb-4 pb-3 border-b border-gray-100">
            {artistName && <p className="text-gray-400 text-sm">{artistName}</p>}
            {songTitle && <h2 className="text-gray-900 font-bold text-lg">{songTitle}</h2>}
          </div>
        )}
        {isEmpty && <p className="mb-3 text-sm text-gray-600">
          표시할 내용이 없어요.{' '}
          <button type="button" onClick={onBackToEdit} className="font-medium text-gray-900 underline underline-offset-2">편집으로 돌아가기</button>
        </p>}
        <SheetBlocks blocks={blocks} referenceVideos={referenceVideos} view={view}
          renderBlockEditor={phonePreview ? undefined : block => {
            const editing = editingBlockId === block.id
            return {
              control: editing ? null : (
                <button
                  type="button"
                  data-edit-toggle
                  onClick={event => {
                    anchorRef.current = { blockId: block.id, top: event.currentTarget.parentElement!.getBoundingClientRect().top }
                    setEditingBlockId(block.id)
                  }}
                  aria-label="블록 텍스트 편집"
                  aria-expanded={false}
                  title="텍스트 편집"
                  className="absolute right-0 top-0 flex size-8 items-center justify-center rounded border border-gray-200 bg-white"
                >
                  <Icon name="pencil" />
                </button>
              ),
              fields: editing ? (
                <PreviewBlockFields block={block} language={language} onChange={onBlockChange}
                  onClose={row => {
                    anchorRef.current = { blockId: block.id, lineId: row.dataset.editRow, top: row.getBoundingClientRect().top }
                    setEditingBlockId(null)
                  }} />
              ) : undefined,
            }
          }}
        />
      </div>
      </div>
    </div>
  )
}
