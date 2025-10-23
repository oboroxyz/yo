'use client'
import { useState } from 'react'
import type { HybridClip } from '@yo-box/extension/components/Clip'
import ClipList from '@yo-box/extension/components/ClipList'

interface FeedListProps {
  initialClips: HybridClip[]
  initialPage: number
  limit: number
}

export default function FeedList({ initialClips, initialPage, limit }: FeedListProps) {
  const [clips, setClips] = useState(initialClips)
  const [page, setPage] = useState(initialPage)
  const [loading, setLoading] = useState(false)
  const [hasMore, setHasMore] = useState(initialClips.length === limit)

  const loadMore = async () => {
    setLoading(true)
    try {
      const nextPage = page + 1
      const response = await fetch(`/api/feed?p=${nextPage}`)
      const data = await response.json()

      if (data.success && data.data.length > 0) {
        setClips([...clips, ...data.data])
        setPage(nextPage)
        setHasMore(data.data.length === limit)
      } else {
        setHasMore(false)
      }
    } catch (error) {
      console.error('Failed to load more clips:', error)
    } finally {
      setLoading(false)
    }
  }

  return (
    <>
      <ul>
        {clips.map((clip) => (
          <ClipList key={clip.attestationId} clip={clip} variant="feed" />
        ))}
      </ul>
      {hasMore && (
        <div className="border-t p-4">
          <button
            onClick={loadMore}
            disabled={loading}
            className="block w-full rounded-lg border bg-white px-4 py-2 text-center font-medium hover:bg-gray-50 disabled:opacity-50"
          >
            {loading ? 'Loading...' : 'Load More'}
          </button>
        </div>
      )}
    </>
  )
}
