'use client'
import { useMiniKit } from '@coinbase/onchainkit/minikit'
import { useEffect } from 'react'

export default function MiniappReady () {
  const { setMiniAppReady, isMiniAppReady } = useMiniKit()

  useEffect(() => {
    if (!isMiniAppReady) {
      setMiniAppReady()
    }
  }, [setMiniAppReady, isMiniAppReady])

  return null
}
