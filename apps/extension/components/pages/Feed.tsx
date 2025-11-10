import { RssSimpleIcon } from '@phosphor-icons/react'
import { useInfiniteQuery } from '@tanstack/react-query'

import type { HybridClip } from '@/components/Clip'
import ClipList from '@/components/ClipList'
import Loading from '@/components/Loading'
import MenuNav from '@/components/Menunav'
import SearchInput from '@/components/SearchInput'
import { fetchFeedClips } from '@/lib/api'
import { useDebouncedSearch } from '@yo-box/extension/hooks/useDebouncedSearch'

const PAGE_SIZE = 20

export default function Feed() {
  const { searchTerm, setSearchTerm, debouncedSearch } = useDebouncedSearch('', {
    minLength: 3,
    delay: 450
  })

  const {
    data: clips,
    isLoading,
    isError,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
    refetch
  } = useInfiniteQuery<HybridClip[], Error, HybridClip[], ['feed-clips', string], number>({
    queryKey: ['feed-clips', debouncedSearch],
    queryFn: ({ pageParam = 1 }) => fetchFeedClips(pageParam, PAGE_SIZE, debouncedSearch || undefined),
    getNextPageParam: (lastPage, pages) => (lastPage.length === PAGE_SIZE ? pages.length + 1 : undefined),
    initialPageParam: 1,
    select: (data) => data.pages.flat()
  })
  const clipItems = clips ?? []
  const showEmptyState = !isLoading && !isError && !debouncedSearch && clipItems.length === 0
  const showNoMatches = !isLoading && !isError && !!debouncedSearch && clipItems.length === 0

  return (
    <div className="flex h-full min-h-screen flex-col">
      <MenuNav />
      <div className="mt-5 flex-1 overflow-y-auto">
        <SearchInput
          label="Search global feed"
          placeholder="Search global feed"
          value={searchTerm}
          onChange={setSearchTerm}
          wrapperClassName="px-4"
        />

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
          <div className="py-6 text-center text-moderate text-sm">No matches found for “{debouncedSearch}”.</div>
        )}

        {clipItems.length > 0 && (
          <>
            <h2 className="flex items-center gap-2 border-b p-2 font-medium text-lg">
              <RssSimpleIcon size={22} />
              Global feed
            </h2>
            <ul>
              {clipItems.map((clip) => (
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
