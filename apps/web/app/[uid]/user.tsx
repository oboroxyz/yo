"use client";
import { BookmarksSimpleIcon, FoldersIcon } from "@phosphor-icons/react";
import ClipLists from "@yo-box/extension/components/ClipLists";
import DarkModeButton from "@yo-box/extension/components/DarkModeButton";
import useClips from "@yo-box/extension/hooks/useClips";
import { normalize } from 'viem/ens';
import { useEnsAddress } from 'wagmi';

export default function UserPage({ params }: { params: { uid: string } }) {
  const { uid } = params;
  const _address = useEnsAddress({
    name: normalize(uid),
  })
  const { data, isLoading } = useClips({ attester: '0x79644701D0e1Ba5b196dE910D34C2Eec2bF2872a' })

  return (
    <div>
      <DarkModeButton />
      <div className="flex flex-col items-center justify-center gap-4 p-8">
        <div className="h-16 w-16 rounded-full border-2 border-black bg-main"></div>
        <p className="font-bold">{uid}</p>
      </div>
      <div>
        <ul className="*:sm:-ml-1 grid min-h-10 w-full grid-cols-3 font-sm *:ml-0 *:flex *:h-full *:items-center *:justify-center *:gap-0.5 *:border-b-2">
          <li className="border-current font-medium"><BookmarksSimpleIcon size={24} weight="duotone" /><span className="xs:block hidden">Clips</span></li>
          <li><FoldersIcon size={24} weight="duotone" /><span className="xs:block hidden">Collections</span></li>
          <li></li>
        </ul>
        <ClipLists data={data?.attestations ?? []} variant="me" isLoading={isLoading} />
      </div>
    </div>
  );
}