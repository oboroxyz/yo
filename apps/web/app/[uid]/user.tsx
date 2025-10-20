"use client";
import { BookmarksSimpleIcon, FoldersIcon } from "@phosphor-icons/react";
import BookmarkLists from "@yo-box/extension/components/BookmarkLists";
import useBookmarks from "@yo-box/extension/hooks/useBookmarks";
import DarkModeButton from "@yo-box/libs/components/DarkModeButton";
import { normalize } from 'viem/ens';
import { useEnsAddress } from 'wagmi';

export default function UserPage({ params }: { params: { uid: string } }) {
  const { uid } = params;
  const _address = useEnsAddress({
    name: normalize(uid),
  })
  const { data, isLoading } = useBookmarks({ attester: '0x79644701D0e1Ba5b196dE910D34C2Eec2bF2872a' })

  return (
    <div>
      <DarkModeButton />
      <div className="flex flex-col items-center justify-center gap-4 p-8">
        <div className="h-16 w-16 rounded-full border-2 border-black bg-main"></div>
        <p className="font-bold">{uid}</p>
      </div>
      <div>
        <ul className="*:-ml-1 grid min-h-8 w-full grid-cols-3 font-sm *:flex *:h-full *:items-center *:justify-center *:gap-0.5 *:border-b-2">
          <li className="border-accent font-medium"><BookmarksSimpleIcon size={24} weight="duotone" />Clips</li>
          <li><FoldersIcon size={24} weight="duotone" />Collections</li>
          <li></li>
        </ul>
        <BookmarkLists data={data?.attestations ?? []} variant="me" isLoading={isLoading} />
      </div>
    </div>
  );
}