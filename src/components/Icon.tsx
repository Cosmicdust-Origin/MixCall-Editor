import type { Icon as PhosphorIcon, IconWeight } from '@phosphor-icons/react/dist/lib/types'
import { ArrowDownIcon } from '@phosphor-icons/react/dist/ssr/ArrowDown'
import { ArrowLeftIcon } from '@phosphor-icons/react/dist/ssr/ArrowLeft'
import { ArrowRightIcon } from '@phosphor-icons/react/dist/ssr/ArrowRight'
import { ArrowUpIcon } from '@phosphor-icons/react/dist/ssr/ArrowUp'
import { ArrowUUpLeftIcon } from '@phosphor-icons/react/dist/ssr/ArrowUUpLeft'
import { ArrowUUpRightIcon } from '@phosphor-icons/react/dist/ssr/ArrowUUpRight'
import { ArrowSquareOutIcon } from '@phosphor-icons/react/dist/ssr/ArrowSquareOut'
import { BellIcon } from '@phosphor-icons/react/dist/ssr/Bell'
import { BookmarkSimpleIcon } from '@phosphor-icons/react/dist/ssr/BookmarkSimple'
import { CaretDownIcon } from '@phosphor-icons/react/dist/ssr/CaretDown'
import { CaretRightIcon } from '@phosphor-icons/react/dist/ssr/CaretRight'
import { CaretUpIcon } from '@phosphor-icons/react/dist/ssr/CaretUp'
import { ChatCircleDotsIcon } from '@phosphor-icons/react/dist/ssr/ChatCircleDots'
import { CheckIcon } from '@phosphor-icons/react/dist/ssr/Check'
import { CircleIcon } from '@phosphor-icons/react/dist/ssr/Circle'
import { ClipboardTextIcon } from '@phosphor-icons/react/dist/ssr/ClipboardText'
import { DotsThreeCircleIcon } from '@phosphor-icons/react/dist/ssr/DotsThreeCircle'
import { EyeIcon } from '@phosphor-icons/react/dist/ssr/Eye'
import { FilmSlateIcon } from '@phosphor-icons/react/dist/ssr/FilmSlate'
import { FootprintsIcon } from '@phosphor-icons/react/dist/ssr/Footprints'
import { GlobeHemisphereWestIcon } from '@phosphor-icons/react/dist/ssr/GlobeHemisphereWest'
import { HeartIcon } from '@phosphor-icons/react/dist/ssr/Heart'
import { KeyIcon } from '@phosphor-icons/react/dist/ssr/Key'
import { LinkIcon } from '@phosphor-icons/react/dist/ssr/Link'
import { LockSimpleIcon } from '@phosphor-icons/react/dist/ssr/LockSimple'
import { MegaphoneIcon } from '@phosphor-icons/react/dist/ssr/Megaphone'
import { MicrophoneStageIcon } from '@phosphor-icons/react/dist/ssr/MicrophoneStage'
import { MusicNoteIcon } from '@phosphor-icons/react/dist/ssr/MusicNote'
import { NotePencilIcon } from '@phosphor-icons/react/dist/ssr/NotePencil'
import { PencilSimpleIcon } from '@phosphor-icons/react/dist/ssr/PencilSimple'
import { PersonArmsSpreadIcon } from '@phosphor-icons/react/dist/ssr/PersonArmsSpread'
import { PersonSimpleRunIcon } from '@phosphor-icons/react/dist/ssr/PersonSimpleRun'
import { PlayIcon } from '@phosphor-icons/react/dist/ssr/Play'
import { PushPinIcon } from '@phosphor-icons/react/dist/ssr/PushPin'
import { ScissorsIcon } from '@phosphor-icons/react/dist/ssr/Scissors'
import { StopIcon } from '@phosphor-icons/react/dist/ssr/Stop'
import { TagIcon } from '@phosphor-icons/react/dist/ssr/Tag'
import { TiktokLogoIcon } from '@phosphor-icons/react/dist/ssr/TiktokLogo'
import { TimerIcon } from '@phosphor-icons/react/dist/ssr/Timer'
import { UserPlusIcon } from '@phosphor-icons/react/dist/ssr/UserPlus'
import { VinylRecordIcon } from '@phosphor-icons/react/dist/ssr/VinylRecord'
import { WavesIcon } from '@phosphor-icons/react/dist/ssr/Waves'
import { XIcon } from '@phosphor-icons/react/dist/ssr/X'
import { XLogoIcon } from '@phosphor-icons/react/dist/ssr/XLogo'
import { YoutubeLogoIcon } from '@phosphor-icons/react/dist/ssr/YoutubeLogo'

interface IconDef {
  component: PhosphorIcon
  weight?: IconWeight
}

// 화면에 쓰는 아이콘의 모양과 색은 모두 여기서 정한다
const ICONS = {
  megaphone: { component: MegaphoneIcon },
  heart: { component: HeartIcon },
  bookmark: { component: BookmarkSimpleIcon },
  pin: { component: PushPinIcon },
  external: { component: ArrowSquareOutIcon },
  bell: { component: BellIcon },
  lock: { component: LockSimpleIcon },
  key: { component: KeyIcon },
  tag: { component: TagIcon },
  pencil: { component: PencilSimpleIcon },
  comment: { component: ChatCircleDotsIcon },
  invite: { component: UserPlusIcon },
  link: { component: LinkIcon, weight: 'bold' },
  clipboard: { component: ClipboardTextIcon },
  note: { component: NotePencilIcon },
  eye: { component: EyeIcon },
  timer: { component: TimerIcon },
  song: { component: MusicNoteIcon },
  artist: { component: MicrophoneStageIcon },
  film: { component: FilmSlateIcon },
  globe: { component: GlobeHemisphereWestIcon },
  check: { component: CheckIcon, weight: 'bold' },
  // 퍼포먼스 종류
  otage: { component: PersonArmsSpreadIcon },
  furicopy: { component: PersonSimpleRunIcon, weight: 'bold' },
  mosh: { component: WavesIcon, weight: 'bold' },
  circle: { component: CircleIcon, weight: 'bold' },
  twostep: { component: FootprintsIcon },
  dnb: { component: VinylRecordIcon },
  etc: { component: DotsThreeCircleIcon },
  // 조작 기호: 버튼 글자색을 따른다
  close: { component: XIcon, weight: 'bold' },
  up: { component: ArrowUpIcon, weight: 'bold' },
  down: { component: ArrowDownIcon, weight: 'bold' },
  left: { component: ArrowLeftIcon, weight: 'bold' },
  right: { component: ArrowRightIcon, weight: 'bold' },
  caretUp: { component: CaretUpIcon, weight: 'bold' },
  caretDown: { component: CaretDownIcon, weight: 'bold' },
  caretRight: { component: CaretRightIcon, weight: 'bold' },
  undo: { component: ArrowUUpLeftIcon, weight: 'bold' },
  redo: { component: ArrowUUpRightIcon, weight: 'bold' },
  scissors: { component: ScissorsIcon, weight: 'bold' },
  play: { component: PlayIcon, weight: 'fill' },
  stop: { component: StopIcon, weight: 'fill' },
  dot: { component: CircleIcon, weight: 'fill' },
  youtube: { component: YoutubeLogoIcon },
  tiktok: { component: TiktokLogoIcon },
  x: { component: XLogoIcon, weight: 'bold' },
} satisfies Record<string, IconDef>

export type IconName = keyof typeof ICONS

interface Props {
  name: IconName
  outline?: boolean // 아직 켜지 않은 상태(좋아요, 북마크). 색을 못 가려도 모양으로 구분된다
  filled?: boolean
  className?: string
}

// 장식용이라 화면 낭독기는 건너뛴다. 아이콘만 있는 버튼에는 aria-label을 따로 단다
export default function Icon({ name, outline = false, filled = false, className = '' }: Props) {
  const def: IconDef = ICONS[name]
  const Glyph = def.component
  const stateFill = name === 'heart' || name === 'bookmark' || name === 'pin'
  const weight = outline ? 'regular' : filled || stateFill ? 'fill' : def.weight ?? 'regular'
  return (
    <Glyph
      aria-hidden="true"
      focusable="false"
      size="1.2em"
      weight={weight}
      className={`inline-block shrink-0 align-[-0.22em] ${className}`}
    />
  )
}
