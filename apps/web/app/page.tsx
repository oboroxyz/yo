'use client'
import { useMiniKit } from '@coinbase/onchainkit/minikit'
import {
  BookmarksSimpleIcon,
  ChatTeardropTextIcon,
  ExamIcon,
  PuzzlePieceIcon,
  RocketLaunchIcon,
} from '@phosphor-icons/react'
import DarkModeButton from '@yo-box/extension/components/DarkModeButton'
import FCIcon from '@yo-box/extension/components/svg/FC'
import LogoIcon from '@yo-box/extension/components/svg/Logo'
import { useEffect } from 'react'

const LIST = [
  { icon: <BookmarksSimpleIcon weight="bold" size={22} />, text: "Clips" },
  { icon: <ChatTeardropTextIcon weight="bold" size={22} />, text: "Reviews" },
  { icon: <ExamIcon weight="bold" size={22} />, text: "Reputations" },
  { icon: <RocketLaunchIcon weight="bold" size={22} />, text: "..." },
];

export default function Home() {
  // If you need to verify the user's identity, you can use the useQuickAuth hook.
  // This hook will verify the user's signature and return the user's FID. You can update
  // this to meet your needs. See the /app/api/auth/route.ts file for more details.
  // Note: If you don't need to verify the user's identity, you can get their FID and other user data
  // via `useMiniKit().context?.user`.
  // const { data, isLoading, error } = useQuickAuth<{
  //   userFid: string;
  // }>("/api/auth");

  const { setMiniAppReady, isMiniAppReady } = useMiniKit()

  useEffect(() => {
    if (!isMiniAppReady) {
      setMiniAppReady()
    }
  }, [setMiniAppReady, isMiniAppReady])

  return (
    <div className="full">
      <DarkModeButton />
      <div className="container mx-auto">
        <div className="flex min-h-screen flex-col items-center gap-4">
          <div className="grid flex-1 place-items-center px-5">
            <div className="flex flex-col items-center gap-4 text-center">
              <h1 className="font-mono text-3xl leading-none">
                <pre className="hidden">yo!</pre>
                <pre>░█░█░█▀█░█</pre>
                <pre>░░█░░█░█░▀</pre>
                <pre>░░▀░░▀▀▀░▀</pre>
              </h1>
              <LogoIcon className="mt-8 mb-2 w-16" />
              <p className="font-bold text-2xl">Your onchain buddy</p>
              <p className="inline-flex flex-wrap items-center justify-center gap-3">
                {LIST.map((item, i) => (
                  <span
                    className="inline-flex items-center gap-1"
                    key={item.text.toLowerCase()}
                  >
                    {i > 0 && <span>&nbsp;/&nbsp;</span>}
                    {item.icon}
                    {item.text}
                  </span>
                ))}
              </p>
              <div className="mt-18 flex flex-col items-center justify-center gap-2">
                <p className="font-bold text-lg uppercase">Coming Soon</p>
                <p className="flex items-center justify-center">
                  <PuzzlePieceIcon size={24} weight="bold" />
                  &nbsp;Browser extension&nbsp;+&nbsp;
                  <FCIcon className="w-6" />
                  &nbsp;Mini App
                </p>
                <p>
                  buiding by&nbsp;
                  <a
                    className="underline"
                    href="https://farcaster.xyz/yujiym"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    @yujiym
                  </a>
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
