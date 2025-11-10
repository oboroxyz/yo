import { BookmarksSimpleIcon, FoldersIcon, PlusIcon } from '@phosphor-icons/react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { useAccount } from 'wagmi'

import type { HybridClip } from '@/components/Clip'
import ClipList from '@/components/ClipList'
import MenuNav from '@/components/Menunav'
import UserInfo from '@/components/UserInfo'
import Loading from '@/components/Loading'
import SearchInput from '@/components/SearchInput'
import { fetchUserClips } from '@/lib/api'
import { useDebouncedSearch } from '@yo-box/libs//extension/useDebouncedSearch'

export default function Home() {
  const { address } = useAccount()
  const [clips, setClips] = useState<HybridClip[]>([])
  const [loading, setLoading] = useState(true)
  const [page, setPage] = useState(1)
  const [hasMore, setHasMore] = useState(false)
  const { searchTerm, setSearchTerm, debouncedSearch } = useDebouncedSearch('', {
    minLength: 3,
    delay: 450
  })
  const limit = 20

  // Fetch user clips on mount and when filters change
  useEffect(() => {
    let ignore = false

    async function loadClips() {
      if (!address) {
        if (!ignore) {
          setClips([])
          setHasMore(false)
          setPage(1)
          setLoading(false)
        }
        return
      }

      setLoading(true)
      try {
        const data = await fetchUserClips(address, 1, limit, debouncedSearch || undefined)
        if (!ignore) {
          setClips(data)
          setHasMore(data.length === limit)
          setPage(1)
        }
      } catch (error) {
        console.error('Failed to fetch user clips:', error)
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

    void loadClips()

    return () => {
      ignore = true
    }
  }, [address, debouncedSearch, limit])

  const loadMore = async () => {
    if (!address || loading || !hasMore) return

    setLoading(true)
    try {
      const nextPage = page + 1
      const data = await fetchUserClips(address, nextPage, limit, debouncedSearch || undefined)

      if (data.length > 0) {
        setClips((prev) => [...prev, ...data])
        setPage(nextPage)
        setHasMore(data.length === limit)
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
      <MenuNav />
      <div className="relative mt-6">
        <UserInfo />
        <Link to="/add" className="menu absolute top-1 right-3 flex h-10 w-10 items-center justify-center rounded-full p-1 shadow-xl">
          <PlusIcon size={20} weight="bold" />
        </Link>
        <SearchInput
          label="Search my clips"
          placeholder="Search my clips"
          value={searchTerm}
          onChange={setSearchTerm}
          wrapperClassName="px-4 pt-3"
        />
        <ul className="*:sm:-ml-1 grid min-h-10 w-full grid-cols-2 font-sm *:ml-0 *:flex *:h-full *:items-center *:justify-center *:gap-0.5 *:border-b-2">
          <li className="border-current font-medium">
            <BookmarksSimpleIcon size={24} weight="duotone" />
            <span className="xs:block hidden">Clips</span>
          </li>
          <li>
            <FoldersIcon size={24} weight="duotone" />
            <span className="xs:block hidden">Collections</span>
          </li>
        </ul>
        {loading && page === 1 ? (
          <Loading className="my-6" />
        ) : (
          <>
            <ul>
              {clips.map((clip) => (
                <ClipList key={clip.attestationId} clip={clip} variant="me" />
              ))}
            </ul>
            {clips.length === 0 && !loading && (
              <div className="p-4 text-center text-moderate text-base">
                {debouncedSearch ? `No matches found for “${debouncedSearch}”.` : 'No clips yet'}
              </div>
            )}
            {hasMore && (
              <div className="border-t p-4">
                <button
                  type="button"
                  onClick={loadMore}
                  disabled={loading}
                  className="block w-full rounded-lg border bg-white px-4 py-2 text-center font-medium hover:bg-gray-50 disabled:opacity-50 dark:bg-gray-800 dark:hover:bg-gray-700"
                >
                  {loading ? 'Loading...' : 'Load More'}
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </>
  )
}
