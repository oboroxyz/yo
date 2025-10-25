'use client'
import ClipList from './ClipList'

export interface ClipMetadata {
  domain: string | null
  domainHash: string | null
  title: string | null
  description: string | null
  image: string | null
  favicon: string | null
  fetchStatus: 'pending' | 'completed' | 'failed'
  lastFetchedAt: string | null
}

export interface HybridClip {
  attestationId: string
  attester: string
  url: string
  comment: string | null
  tags: string[] | null
  createdAt: number
  revoked: boolean
  meta?: ClipMetadata
}

export default function Clip({ clip }: { clip: HybridClip }) {
  return (
    <div className="py-16">
      <header className="border-b">
        <a href={clip.url} target="_blank" rel="noreferrer">
          {clip.meta?.image && (
            <div className="overflow-hidden">
              <img src={clip.meta.image} alt={clip.meta?.title || 'Clip preview'} className="h-auto w-full" />
            </div>
          )}
          <div className="px-3 py-4">
            <h1 className="inline-flex items-center gap-1.5 font-bold text-xl">
              {clip.meta?.favicon && <img src={clip.meta.favicon} alt="*" className="h-4 w-4" />}
              <span>{clip.meta?.title || clip.url}</span>
            </h1>
            {clip.meta?.description && <p className="px-0.5 text-moderate text-sm">{clip.meta.description}</p>}
          </div>
        </a>
      </header>
      <ul>
        <ClipList clip={clip} variant="url" />
      </ul>
    </div>
  )
}
