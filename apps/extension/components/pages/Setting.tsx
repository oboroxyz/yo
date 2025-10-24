import MenuNav from '@/components/Menunav'
import UserInfo from '@/components/UserInfo'
import { getName } from '@coinbase/onchainkit/identity'
import { ArrowUpRightIcon, SignOutIcon } from '@phosphor-icons/react'
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router'
import { base } from 'viem/chains'
import { useAccount, useDisconnect } from 'wagmi'
import { browser } from 'wxt/browser'

export default function Setting() {
  const navigate = useNavigate()
  const { disconnectAsync } = useDisconnect()
  const { address } = useAccount()
  const [userName, setUsername] = useState<string | null>(null)

  const handleSignOut = async () => {
    await disconnectAsync()
    navigate('/')
  }

  useEffect(() => {
    const fetchName = async () => {
      if (!address) return
      const name = await getName({ address, chain: base })
      setUsername(name)
    }
    fetchName()
  }, [address])

  console.log('userName:', userName)

  return (
    <div>
      <MenuNav />
      <div className="mt-6">
        <div className="flex flex-col items-center justify-center gap-2">
          <UserInfo />
          <ul className="menu-list">
            <li>
              <button
                type="button"
                onClick={async (_e) => {
                  if (!userName) return
                  browser.tabs.create({
                    url: `https://yo.box/${userName}`
                  })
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
