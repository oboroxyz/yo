import { HeaderNav } from '@/components/Layout'
import UserInfo from '@/components/UserInfo'
import { SignInButton, useProfile } from '@farcaster/auth-kit'
import { ArrowUpRightIcon, SignOutIcon } from '@phosphor-icons/react'
import { useNavigate } from 'react-router'
import { useDisconnect } from 'wagmi'

export default function Setting() {
  const navigate = useNavigate()
  const { disconnectAsync } = useDisconnect()
  const profile = useProfile()
  const {
    isAuthenticated,
    profile: { fid, username, displayName, custody, bio, pfpUrl }
  } = profile

  const handleSignOut = async () => {
    await disconnectAsync()
    navigate('/')
  }

  return (
    <div>
      <HeaderNav />
      <div className="mt-12">
        <div className="flex flex-col items-center justify-center gap-2">
          <UserInfo />
          <ul className="menu-list">
            <li>
              <a href={`https://yo.box/${username}`} target="_blank" rel="noopener noreferrer">
                <span className="">My Page</span>
                <ArrowUpRightIcon size={20} />
              </a>
            </li>
            <li>
              <button type="button" onClick={handleSignOut}>
                <span>Signout</span>
                <SignOutIcon size={20} weight="bold" />
              </button>
            </li>
          </ul>
          <div className="mt-4">{isAuthenticated ? custody : <SignInButton />}</div>
        </div>
      </div>
    </div>
  )
}
