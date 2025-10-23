'use server'
import type { HybridClip } from '@yo-box/extension/components/Clip'
import FeedList from './FeedList'
import type { Metadata } from 'next'

interface ApiResponse {
  success: boolean
  data: HybridClip[]
}

const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:8787'

async function fetchFeedClips(page = 1, limit = 20): Promise<HybridClip[]> {
  try {
    const offset = (page - 1) * limit
    const response = await fetch(`${API_BASE_URL}/api/clips/feed?limit=${limit}&offset=${offset}`, {
      cache: 'no-store'
    })

    if (!response.ok) {
      console.error('Failed to fetch feed clips:', response.statusText)
      return []
    }

    const result: ApiResponse = await response.json()
    return result.success ? result.data : []
  } catch (error) {
    console.error('Failed to fetch feed clips:', error)
    return []
  }
}

export const generateMetadata = async (): Promise<Metadata> => {
  return {
    title: `[yo!] Feed`
  }
}

export default async function Feed() {
  const limit = 20

  // Fetch initial clips server-side
  const initialClips = await fetchFeedClips(1, limit)

  return (
    <div className="container mx-auto min-w-screen-sm">
      <div className="border-b px-4 py-3">
        <h1 className="font-bold text-xl">Feed</h1>
      </div>
      <FeedList initialClips={initialClips} initialPage={1} limit={limit} />
    </div>
  )
}
