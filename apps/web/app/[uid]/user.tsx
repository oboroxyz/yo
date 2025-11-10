'use client'
import { Avatar } from '@coinbase/onchainkit/identity'
import { BookmarksSimpleIcon, FoldersIcon } from '@phosphor-icons/react'
import type { HybridClip } from '@yo-box/extension/components/Clip'
import DarkModeButton from '@yo-box/extension/components/DarkModeButton'
import { base } from 'viem/chains'

import UserClipList from './UserClipList'

interface UserPageProps {
  params: { uid: string; address: `0x${string}` }
  initialClips: HybridClip[]
  page: number
  limit: number
  initialSearchTerm?: string
}

export default function UserPage({ params, initialClips, page, limit, initialSearchTerm }: UserPageProps) {
  const { uid, address } = params

  return (
    <div>
      <DarkModeButton />
      <div className="flex flex-col items-center justify-center gap-4 p-8">
        <Avatar address={address} chain={base as any} className="h-16 w-16 rounded-full" />
        <p className="font-bold">{uid}</p>
      </div>
      <div>
        <ul className="*:sm:-ml-1 grid min-h-10 w-full grid-cols-2 font-sm *:ml-0 *:flex *:h-full *:items-center *:justify-center *:gap-0.5 *:border-b-2">
          <li className="border-current font-medium">
            <BookmarksSimpleIcon size={24} weight="duotone" />
            <span className="xs:block hidden">Clips</span>
          </li>
          <li>
            <FoldersIcon size={24} weight="duotone" />
            <span className="xs:block hidden">Collections</span>
          </li>
          {/* <li></li> */}
        </ul>
        <UserClipList
          uid={uid}
          initialClips={initialClips}
          initialPage={page}
          limit={limit}
          initialSearchTerm={initialSearchTerm}
        />
      </div>
    </div>
  )
}
