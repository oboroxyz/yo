'use client'
import { Avatar } from '@coinbase/onchainkit/identity'
import { BookmarksSimpleIcon, FoldersIcon } from '@phosphor-icons/react'
import type { HybridClip } from '@yo-box/extension/components/Clip'
import ClipList from '@yo-box/extension/components/ClipList'
import DarkModeButton from '@yo-box/extension/components/DarkModeButton'
import { base } from 'viem/chains'

interface UserPageProps {
  params: { uid: string; address: `0x${string}` }
  initialClips: HybridClip[]
}

export default function UserPage({ params, initialClips }: UserPageProps) {
  const { uid, address } = params

  return (
    <div>
      <DarkModeButton />
      <div className="flex flex-col items-center justify-center gap-4 p-8">
        <Avatar address={address} chain={base} className="h-16 w-16 rounded-full" />
        <p className="font-bold">{uid}</p>
      </div>
      <div>
        <ul className="*:sm:-ml-1 grid min-h-10 w-full grid-cols-3 font-sm *:ml-0 *:flex *:h-full *:items-center *:justify-center *:gap-0.5 *:border-b-2">
          <li className="border-current font-medium">
            <BookmarksSimpleIcon size={24} weight="duotone" />
            <span className="xs:block hidden">Clips</span>
          </li>
          <li>
            <FoldersIcon size={24} weight="duotone" />
            <span className="xs:block hidden">Collections</span>
          </li>
          <li></li>
        </ul>
        <ul>
          {initialClips.map((clip) => (
            <ClipList key={clip.attestationId} clip={clip} variant="me" />
          ))}
        </ul>
      </div>
    </div>
  )
}
