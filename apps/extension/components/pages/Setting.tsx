import MenuNav from '@/components/Menunav'
import UserInfo from '@/components/UserInfo'
import { ArrowUpRightIcon, SignOutIcon } from '@phosphor-icons/react'
import { useNavigate } from 'react-router'
import { useAccount, useDisconnect, useEnsName } from 'wagmi'
import { mainnet } from 'wagmi/chains'

export default function Setting() {
  const navigate = useNavigate()
  const { disconnectAsync } = useDisconnect()
  const { address } = useAccount()
  const { data: ensName } = useEnsName({
    address,
    chainId: mainnet.id
  })

  const handleSignOut = async () => {
    await disconnectAsync()
    navigate('/')
  }

  return (
    <div>
      <MenuNav />
      <div className="mt-8">
        <div className="flex flex-col items-center justify-center gap-2">
          <UserInfo />
          <ul className="menu-list">
            <li>
              <button
                type="button"
                onClick={() => {
                  const url = `https://yo.box/${ensName || address}`
                  const chromeApi = (globalThis as any).chrome
                  if (chromeApi?.tabs) {
                    chromeApi.tabs.create({ url })
                  } else {
                    window.open(url, '_blank')
                  }
                }}
              >
                <span className="">My Page</span>
                <ArrowUpRightIcon size={20} />
              </button>
            </li>
            <li>
              <button type="button" onClick={handleSignOut}>
                <span>Signout</span>
                <SignOutIcon size={20} weight="bold" />
              </button>
            </li>
          </ul>
        </div>
      </div>
    </div>
  )
}
