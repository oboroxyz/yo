import { Avatar, Name } from '@coinbase/onchainkit/identity'
import { base } from 'viem/chains'
import { useAccount } from 'wagmi'

export default function UserInfo() {
  const { address } = useAccount()

  return (
    <div className="flex flex-col items-center justify-center gap-2">
      <div className="flex flex-col items-center justify-center gap-2 p-4">
        <Avatar address={address} chain={base} className="h-10 w-10" />
        <Name address={address} chain={base} className="font-bold" />
      </div>
    </div>
  )
}
