'use client'
import { Avatar, Name } from '@coinbase/onchainkit/identity'
import { ClockIcon, PencilSimpleLineIcon } from '@phosphor-icons/react'
import { formatTimestamp, shortAddr } from '@yo-box/libs/utils/format'
import { Link } from 'react-router'
import { base } from 'viem/chains'

import UniversalLink from './UniversalLink'

export default function ClipList({ clip, variant = 'me' }: { clip: any; variant: 'url' | 'me' | 'feed' }) {
  const isEditable = variant === 'me' && !clip.revoked

  return (
    <li key={clip.attestationId} className="relative min-h-14 border-b px-3 py-2.5 leading-5">
      {variant !== 'url' && (
        <UniversalLink href={clip.url} target="_blank" rel="noreferrer" className="hover:underline">
          <h3 className="inline-flex items-center gap-1.5 py-1 font-medium">
            {clip.meta?.favicon && <img src={clip.meta.favicon} alt="*" className="h-4 w-4" />}
            <span>{clip.meta?.title || clip.url}</span>
          </h3>
        </UniversalLink>
      )}
      <div className="flex flex-wrap items-center gap-1 py-1">
        {variant !== 'me' && (
          <>
            <Avatar address={clip.attester} chain={base} className="h-4.5 w-4.5 overflow-hidden rounded-full" />
            <Name address={clip.attester} chain={base} className="font-medium" />
          </>
        )}
        {clip.comment && (
          <p className="text-moderate text-sm">
            <span className="px-0.5 text-moderate text-sm">&ldquo;</span>
            {clip.comment}
            <span className="px-0.5 text-moderate text-sm">&rdquo;</span>
          </p>
        )}
      </div>
      <div>
        {clip.tags && clip.tags.length > 0 && (
          <div className="flex flex-wrap gap-1.5 px-0.5 text-blue-600 text-sm">
            {clip.tags.map((tag: string) => (
              <span key={tag.trim()}>#{tag}</span>
            ))}
          </div>
        )}
      </div>
      <MetaInfo clip={clip} isEditable={isEditable} />
    </li>
  )
}

export const MetaInfo = ({ clip, isEditable = false }: { clip: any; isEditable?: boolean }) => {
  return (
    <div className="flex items-center gap-1.5 px-0.5 text-moderate text-xxs flex-wrap">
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
      {isEditable && (
        <>
          <span>·</span>
          <Link to={`/edit?uid=${clip.attestationId}`} state={{ clip }} className="inline-flex items-center">
            <PencilSimpleLineIcon size={14} className="shrink-0" />
          </Link>
        </>
      )}
    </div>
  )
}
