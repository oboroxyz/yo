import ClipLists from '@/components/ClipLists'
import UserInfo from '@/components/UserInfo'
import useClips from '@/hooks/useClips'
import { useAccount } from 'wagmi'

export default function MyList() {
  const { address } = useAccount()
  const { data, isLoading } = useClips({ attester: address })

  return (
    <div>
      <div className="mt-12">
        <div className="flex flex-col items-center justify-center gap-2">
          <UserInfo />
          <ClipLists data={data?.attestations ?? []} variant="me" isLoading={isLoading} />
        </div>
      </div>
    </div>
  )
}
