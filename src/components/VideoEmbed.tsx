'use client';

import { useMemo } from 'react';
import EmbedIframe from '@/components/EmbedIframe';
import { getVideoKey, parsePlayableVideo, type PlayableVideo } from '@/lib/video';
import Icon from '@/components/Icon';

interface VideoEmbedProps {
  url: string;
  label?: string;
  compact?: boolean;
}

function parseUrl(url: string): { type: 'youtube' | 'tiktok' | 'twitter' | 'other'; video?: PlayableVideo } {
  try {
    const video = parsePlayableVideo(url);
    if (video) return { type: video.provider, video };

    const host = new URL(url).hostname.replace('www.', '');

    if (host === 'twitter.com' || host === 'x.com') {
      return { type: 'twitter' };
    }

    return { type: 'other' };
  } catch {
    return { type: 'other' };
  }
}

export default function VideoEmbed({ url, label, compact = false }: VideoEmbedProps) {
  const parsed = useMemo(() => parseUrl(url), [url]);

  const video = parsed.video;

  // TikTok의 compact 표시는 아래의 일반 링크를 쓴다
  if (video && (video.provider === 'youtube' || !compact)) {
    return (
      <div className={compact ? 'mt-2' : 'mt-3'}>
        {label && (
          <p className="text-xs text-gray-400 mb-1 flex items-center gap-1">
            <Icon name="film" />
            <span>{label}</span>
          </p>
        )}
        {compact ? (
          <a
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 text-xs text-red-600 hover:text-red-700
                       bg-red-50 border border-red-200 rounded ps-1.5 pe-2 py-1 transition-colors"
          >
            <Icon name="youtube" />
            <span className="truncate max-w-[200px]">{url}</span>
            <Icon name="external" />
          </a>
        ) : (
          <div className="relative w-full" style={{ paddingTop: '56.25%' }}>
            <EmbedIframe
              key={`${getVideoKey(video)}-${video.start}`}
              video={video}
              start={video.start || undefined}
              title={label ?? (video.provider === 'tiktok' ? 'TikTok 참고영상' : 'YouTube 참고영상')}
              lazy={video.provider === 'tiktok'}
              className="absolute inset-0 w-full h-full rounded-lg"
            />
          </div>
        )}
      </div>
    );
  }

  if (parsed.type === 'twitter') {
    return (
      <div className={compact ? 'mt-2' : 'mt-3'}>
        {label && (
          <p className="text-xs text-gray-400 mb-1 flex items-center gap-1">
            <Icon name="link" />
            <span>{label}</span>
          </p>
        )}
        <a
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={label ? `${label} X 링크 열기` : 'X 링크 열기'}
          className="inline-flex items-center gap-2 text-xs text-sky-600 hover:text-sky-700
                     bg-sky-50 border border-sky-200 rounded ps-1.5 pe-2 py-1 transition-colors"
        >
          <Icon name="x" />
          <span className="truncate max-w-[240px]">{url}</span>
          <Icon name="external" />
        </a>
      </div>
    );
  }
  return (
    <div className={compact ? 'mt-2' : 'mt-3'}>
      {label && (
        <p className="text-xs text-gray-400 mb-1 flex items-center gap-1">
          <Icon name="link" />
          <span>{label}</span>
        </p>
      )}
      <a
        href={url}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center gap-2 text-xs text-gray-600 hover:text-gray-700
                   bg-gray-100 border border-gray-200 rounded ps-2 pe-1.5 py-1 transition-colors"
      >
        <span className="truncate max-w-[240px]">{url}</span>
        <Icon name="external" />
      </a>
    </div>
  );
}
