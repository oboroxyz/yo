'use client'
import { Avatar, Name } from '@coinbase/onchainkit/identity'
import { ClockIcon } from '@phosphor-icons/react'
import { formatTimestamp, shortAddr } from '@yo-box/libs/utils/format'
import { base } from 'viem/chains'

export default function ClipList({ clip, variant = 'me' }: { clip: any; variant: 'url' | 'me' | 'feed' }) {
  return (
    <li key={clip.id} className="min-h-14 border-b px-3 py-2.5 leading-5">
      {variant === 'url' && (
        <>
          <div className="flex items-center gap-1 py-1">
            <Avatar address={clip.attester} chain={base} className="h-4.5 w-4.5" />
            <Name address={clip.attester} chain={base} className="font-medium" />
          </div>
          <div>{clip.comment && <p className="pb-1">{clip.comment}</p>}</div>
        </>
      )}
      <div>
        {clip.tags && clip.tags.length > 0 && (
          <div className="flex gap-1.5 px-0.5 text-blue-600 text-sm">
            {clip.tags.map((tag) => (
              <span key={tag.trim()}>#{tag}</span>
            ))}
          </div>
        )}
      </div>
      <div className="flex items-center gap-1.5 px-0.5 text-moderate text-xxs">
        <div className="flex items-center gap-0.5">
          <ClockIcon size={14} className="shrink-0" />
          <span>{formatTimestamp(clip.createdAt)}</span>
        </div>
        {clip.meta?.domain && (
          <>
            <span>·</span>
            <div>{clip.meta.domain}</div>
          </>
        )}
        {clip.attestationId && (
          <>
            <span>·</span>
            <a
              href={`https://base-sepolia.easscan.org/attestation/view/${clip.attestationId}`}
              target="_blank"
              className="underline"
              rel="noreferrer"
            >
              {shortAddr(clip.attestationId, 10)}
            </a>
          </>
        )}
      </div>
    </li>
  )
}
