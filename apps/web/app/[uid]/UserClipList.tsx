'use client'
import { useEffect, useMemo, useRef, useState } from 'react'
import type { HybridClip } from '@yo-box/extension/components/Clip'
import ClipList from '@yo-box/extension/components/ClipList'
import SearchInput from '@yo-box/extension/components/SearchInput'
import { useDebouncedSearch } from '@yo-box//extension/hooks/useDebouncedSearch'
import { normalizeSearchQuery } from '@yo-box/libs/utils/search'

interface UserClipListProps {
  uid: string
  initialClips: HybridClip[]
  initialPage: number
  limit: number
  initialSearchTerm?: string
}

export default function UserClipList({ uid, initialClips, initialPage, limit, initialSearchTerm = '' }: UserClipListProps) {
  const [clips, setClips] = useState(initialClips)
  const [page, setPage] = useState(initialPage)
  const [loading, setLoading] = useState(false)
  const [hasMore, setHasMore] = useState(initialClips.length === limit)
  const normalizedInitialSearch = useMemo(() => normalizeSearchQuery(initialSearchTerm), [initialSearchTerm])
  const { searchTerm, setSearchTerm, debouncedSearch } = useDebouncedSearch(initialSearchTerm, {
    minLength: 3,
    delay: 450
  })
  const isFirstLoadRef = useRef(true)

  useEffect(() => {
    setSearchTerm(initialSearchTerm)
  }, [initialSearchTerm, setSearchTerm])

  useEffect(() => {
    setClips(initialClips)
    setPage(initialPage)
    setHasMore(initialClips.length === limit)
  }, [initialClips, initialPage, limit])

  useEffect(() => {
    if (isFirstLoadRef.current && debouncedSearch === normalizedInitialSearch) {
      isFirstLoadRef.current = false
      return
    }
    isFirstLoadRef.current = false

    let ignore = false

    const fetchClips = async () => {
      setLoading(true)
      try {
        const params = new URLSearchParams({ uid, p: '1', limit: String(limit) })
        if (debouncedSearch) {
          params.set('q', debouncedSearch)
        }

        const response = await fetch(`/api/user-clips?${params.toString()}`)
        const data = await response.json()

        if (!ignore) {
          if (data.success && Array.isArray(data.data)) {
            setClips(data.data)
            setPage(1)
            setHasMore(data.data.length === limit)
          } else {
            setClips([])
            setHasMore(false)
          }
        }
      } catch (error) {
        console.error('Failed to search user clips:', error)
        if (!ignore) {
          setClips([])
          setHasMore(false)
        }
      } finally {
        if (!ignore) {
          setLoading(false)
        }
      }
    }

    void fetchClips()

    return () => {
      ignore = true
    }
  }, [uid, debouncedSearch, limit, normalizedInitialSearch])

  const loadMore = async () => {
    if (loading || !hasMore) return

    setLoading(true)
    try {
      const nextPage = page + 1
      const params = new URLSearchParams({ uid, p: String(nextPage), limit: String(limit) })
      if (debouncedSearch) {
        params.set('q', debouncedSearch)
      }
      const response = await fetch(`/api/user-clips?${params.toString()}`)
      const data = await response.json()

      if (data.success && data.data.length > 0) {
        setClips((prev) => [...prev, ...data.data])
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
      <SearchInput
        label="Search this user's clips"
        placeholder="Search this user's clips"
        value={searchTerm}
        onChange={setSearchTerm}
        wrapperClassName="px-4 pb-4"
      />
      <ul>
        {clips.map((clip) => (
          <ClipList key={clip.attestationId} clip={clip} variant="me" />
        ))}
      </ul>
      {clips.length === 0 && !loading && (
        <div className="p-4 text-center text-sm text-black/70">
          {debouncedSearch ? `No matches found for “${debouncedSearch}”.` : 'No clips yet.'}
        </div>
      )}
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
