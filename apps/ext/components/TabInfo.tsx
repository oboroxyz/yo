import { LinkIcon } from '@phosphor-icons/react'
import { useEffect, useState } from 'react'
import { browser } from 'wxt/browser'

export default function Top() {
  const [tab, setTab] = useState({})

  useEffect(() => {
    browser.tabs.query({ active: true, currentWindow: true }).then((tabs) => {
      setTab(tabs?.[0])
    })
  }, [])

  return (
    <div className="px-4 pt-5 pb-6">
      <h3 className="inline-flex items-center gap-1.5 whitespace-pre-wrap font-bold text-lg">
        <img src={tab?.favIconUrl} alt={tab?.title ?? ''} className="h-6 w-6" />
        <span className="text-sm">{tab?.title ?? ''}</span>
      </h3>
      <div className="mt-1.5 overflow-hidden text-black/70 text-xs">
        <span className="flex pl-1">
          <LinkIcon size={16} className="mr-1.5 shrink-0" />
          <p className="overflow-hidden text-ellipsis whitespace-nowrap">{tab?.url ?? ''}</p>
        </span>
      </div>
    </div>
  )
}
