import type { Metadata } from 'next'
import Link from 'next/link'
import Icon from '@/components/Icon'
import { UPDATES } from '@/lib/updates'

export const metadata: Metadata = { title: '업데이트 내역 | 믹스콜 에디터' }

export default function UpdatesPage() {
  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white border-b border-gray-200 px-4 py-4">
        <div className="max-w-160 mx-auto">
          <Link href="/" className="inline-flex items-center gap-1 text-red-500 font-black text-base sm:text-xl hover:opacity-80 transition-opacity">
            <Icon name="megaphone" />믹스콜 에디터
          </Link>
        </div>
      </header>
      <main className="max-w-2xl mx-auto px-4 py-6 break-keep">
        <h1 className="text-lg font-bold text-gray-900">업데이트 내역</h1>
        <p className="mt-1 text-xs text-gray-600">주요 기능만 기재</p>
        <ul className="mt-4 divide-y divide-gray-200">
          {UPDATES.map(entry => (
            <li key={entry.title} className="py-4">
              <h2 className="flex flex-wrap items-baseline gap-x-2 font-bold text-gray-900">
                {entry.title}
                {entry.date && <span className="text-xs font-normal text-gray-600">{entry.date}</span>}
              </h2>
              <ul className="mt-1 list-disc pl-5 text-sm leading-relaxed text-gray-700">
                {entry.items.map(item => <li key={item}>{item}</li>)}
              </ul>
            </li>
          ))}
        </ul>
      </main>
    </div>
  )
}
