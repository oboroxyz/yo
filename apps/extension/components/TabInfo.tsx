import { LinkIcon } from '@phosphor-icons/react'
import { useEffect, useMemo, useState } from 'react'
import { browser } from 'wxt/browser'

import type { HybridClip } from './Clip'
import { MetaInfo } from './ClipList'

type ClipPreview = Pick<HybridClip, 'url' | 'meta'>

type TabPreview = {
  url: string
  favIconUrl: string
  title: string
}

const DEFAULT_TAB: TabPreview = {
  url: '',
  favIconUrl: '',
  title: ''
}

function fromClip(clip: ClipPreview): TabPreview {
  return {
    url: clip.url ?? '',
    favIconUrl: clip.meta?.favicon ?? '',
    title: clip.meta?.title ?? ''
  }
}

async function getActiveTab(): Promise<TabPreview> {
  const tabs = await browser.tabs.query({ active: true, currentWindow: true })
  const active = tabs?.[0]

  return {
    url: active?.url ?? '',
    favIconUrl: active?.favIconUrl ?? '',
    title: active?.title ?? ''
  }
}

export default function TabInfo({ clip }: { clip?: ClipPreview }) {
  const [tab, setTab] = useState<TabPreview>(clip ? fromClip(clip) : DEFAULT_TAB)

  const clipPreview = useMemo(() => (clip ? fromClip(clip) : null), [clip])

  useEffect(() => {
    if (clipPreview) {
      setTab(clipPreview)
      return
    }

    let isMounted = true

    getActiveTab().then((activeTab) => {
      if (isMounted) {
        setTab(activeTab)
      }
    })

    return () => {
      isMounted = false
    }
  }, [clipPreview])

  return (
    <div className="px-4 pt-5 pb-6">
      <h3 className="inline-flex items-center gap-1.5 whitespace-pre-wrap font-bold text-lg">
        <img src={tab.favIconUrl} alt={tab.title} className="h-6 w-6" />
        <span className="text-sm">{tab.title}</span>
      </h3>
      <div className="mt-1.5 overflow-hidden text-black/70 text-xs">
        <span className="flex pl-1">
          <LinkIcon size={16} className="mr-1.5 shrink-0" />
          <p className="overflow-hidden text-ellipsis whitespace-nowrap">{tab.url}</p>
        </span>
      </div>
      {clip && (
        <div className='-mb-3 mt-5'>
          <MetaInfo clip={clip} />
        </div>
      )}
    </div>
  )
}
