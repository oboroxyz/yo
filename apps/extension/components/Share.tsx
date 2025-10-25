import {XLogoIcon} from '@phosphor-icons/react'
import { browser } from 'wxt/browser'
import FarcasterLogoIcon from '@/components/svg/FC'

const ShareFarcasterUrl = (text: string, attestationId: string) => 'https://farcaster.xyz/~/compose?text='
  + encodeURIComponent(text || 'cliped!') +
  '&embeds[]=' + encodeURIComponent(`https://yo.box/p/${attestationId}`)

const ShareOnX = (text: string, attestationId: string) => 'https://x.com/intent/post?text='
  + encodeURIComponent(text || 'cliped!') +
  '&url=' + encodeURIComponent(`https://yo.box/p/${attestationId}`)

export default function Share({text, attestationId}: {url?: string, text?: string, attestationId: string}) {
  return (
    <div className="flex items-center justify-center gap-3 py-4">
      <button type="button" className="btn-outline flex h-10 flex-1 items-center justify-center text-center" onClick={() => browser.windows.create({ url: ShareFarcasterUrl(text || '', attestationId), height: 600, width: 400 })}>Share <FarcasterLogoIcon className="w-6" /></button>
      <button type="button" className="btn-outline flex h-10 flex-1 items-center justify-center" onClick={() => browser.windows.create({ url: ShareOnX(text || '', attestationId), height: 600, width: 400 })}>Share <XLogoIcon size={22} /></button>
    </div>
  )
}
