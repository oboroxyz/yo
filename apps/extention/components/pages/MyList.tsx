import BookmarkLists from '@/components/BookmarkLists'
import UserInfo from '@/components/UserInfo'
import useBookmarks from '@/hooks/useBookmarks'
import { useAccount } from 'wagmi'

export default function MyList() {
  const { address } = useAccount()
  const { data, isLoading } = useBookmarks({ attester: address })

  return (
    <div>
      <div className="mt-12">
        <div className="flex flex-col items-center justify-center gap-2">
          <UserInfo />
          <BookmarkLists data={data?.attestations ?? []} variant="me" isLoading={isLoading} />
        </div>
      </div>
    </div>
  )
}
