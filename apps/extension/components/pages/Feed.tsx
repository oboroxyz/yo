import { MagnifyingGlassIcon, RssSimpleIcon } from '@phosphor-icons/react'
import { useInfiniteQuery } from '@tanstack/react-query'
import { useMemo, useState } from 'react'

import type { HybridClip } from '@/components/Clip'
import ClipList from '@/components/ClipList'
import Loading from '@/components/Loading'
import MenuNav from '@/components/Menunav'
import { fetchFeedClips } from '@/lib/api'

const PAGE_SIZE = 20

export default function Feed() {
  const {
    data: clips,
    isLoading,
    isError,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
    refetch
  } = useInfiniteQuery<HybridClip[], Error, HybridClip[], ['feed-clips'], number>({
    queryKey: ['feed-clips'],
    queryFn: ({ pageParam = 1 }) => fetchFeedClips(pageParam, PAGE_SIZE),
    getNextPageParam: (lastPage, pages) => (lastPage.length === PAGE_SIZE ? pages.length + 1 : undefined),
    initialPageParam: 1,
    select: (data) => data.pages.flat()
  })
  const clipItems = clips ?? []
  const [searchTerm, setSearchTerm] = useState('')
  const normalizedSearch = searchTerm.trim().toLowerCase()

  const filteredClips = useMemo(() => {
    if (!normalizedSearch) {
      return clipItems
    }

    return clipItems.filter((clip) => {
      const haystacks: Array<string | null | undefined> = [
        clip.comment,
        clip.url,
        clip.meta?.title,
        clip.meta?.description,
        clip.meta?.domain,
        clip.attester
      ]

      if (Array.isArray(clip.tags)) {
        haystacks.push(clip.tags.join(' '))
      }

      return haystacks.some((value) => value?.toLowerCase().includes(normalizedSearch))
    })
  }, [clipItems, normalizedSearch])

  const showEmptyState = !isLoading && !isError && !normalizedSearch && clipItems.length === 0
  const showNoMatches = !isLoading && !isError && !!normalizedSearch && filteredClips.length === 0

  return (
    <div className="flex h-full min-h-screen flex-col">
      <MenuNav />
      <div className="mt-5 flex-1 overflow-y-auto">
        <div className="px-4">
          <label htmlFor="feed-search" className="sr-only">
            Search global feed
          </label>
          <div className="relative">
            <MagnifyingGlassIcon
              size={18}
              weight="bold"
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-moderate -mt-1.5"
            />
            <input
              id="feed-search"
              type="search"
              placeholder="Search"
              value={searchTerm}
              onChange={(event) => setSearchTerm(event.target.value)}
              className="w-full rounded-full border pl-9 pr-3 py-2 text-sm outline-none search-cancel:appearance-none"
            />
          </div>
        </div>

        {isLoading && clipItems.length === 0 && <Loading />}
        {isError && (
          <div className="py-6 text-center text-red-600 text-sm">
            Failed to load feed.
            <button type="button" className="ml-2 underline" onClick={() => refetch()}>
              Retry
            </button>
          </div>
        )}

        {showEmptyState && <div className="py-6 text-center text-moderate text-sm">No clips yet.</div>}
        {showNoMatches && (
          <div className="py-6 text-center text-moderate text-sm">No matches found for “{searchTerm}”.</div>
        )}

        {filteredClips.length > 0 && (
          <>
            <h2 className="flex items-center gap-2 border-b p-2 font-medium text-lg">
              <RssSimpleIcon size={22} />
              Global feed
            </h2>
            <ul>
              {filteredClips.map((clip) => (
                <ClipList key={clip.attestationId} clip={clip} variant="feed" />
              ))}
            </ul>
          </>
        )}

        {hasNextPage && (
          <div className="border-t pt-4">
            <button
              type="button"
              onClick={() => fetchNextPage()}
              disabled={isFetchingNextPage}
              className="block w-full rounded-lg border bg-white px-4 py-2 text-center font-medium text-sm hover:bg-gray-50 disabled:opacity-50"
            >
              {isFetchingNextPage ? 'Loading...' : 'Load More'}
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
