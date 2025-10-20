import ClipLists from '@/components/ClipLists'
import { HeaderNav } from '@/components/Layout'
import TabInfo from '@/components/TabInfo'
import useClips from '@/hooks/useClips'
import { useEffect, useState } from 'react'
import { browser } from 'wxt/browser'

export default function List() {
  const [url, setUrl] = useState<string>('')

  useEffect(() => {
    browser.tabs.query({ active: true, currentWindow: true }).then((tabs) => {
      setUrl(tabs?.[0].url)
    })
  }, [])

  const { data, isLoading } = useClips({ url })

  return (
    <div>
      <HeaderNav />
      <div className="mt-10">
        <TabInfo />
        <ClipLists data={data?.attestations ?? []} variant="url" isLoading={isLoading} />
      </div>
    </div>
  )
}
