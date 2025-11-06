import { getName } from '@coinbase/onchainkit/identity'
import { ArrowUpRightIcon, SignOutIcon, UserSquareIcon, MoonIcon, TextIndentIcon } from '@phosphor-icons/react'
import { type ChangeEvent, useEffect, useId, useState } from 'react'
import { useNavigate } from 'react-router'
import { base } from 'viem/chains'
import { useAccount, useDisconnect } from 'wagmi'
import { browser } from 'wxt/browser'

import MenuNav from '@/components/Menunav'
import UserInfo from '@/components/UserInfo'
import { type ContentMenuPosition, getContentMenuPosition, setContentMenuPosition, type ThemePreference } from '@/lib/preferences'
import { OPTIONS } from '@/components/DarkModeButton'
import { useDarkMode } from '@/hooks/useDarkMode'

export default function Setting() {
  const navigate = useNavigate()
  const { disconnectAsync } = useDisconnect()
  const { address } = useAccount()
  const [userName, setUsername] = useState<string | null>(null)
  const [contentMenuPosition, setContentMenuPositionState] = useState<ContentMenuPosition>('top-right')
  const [isMenuPositionLoading, setIsMenuPositionLoading] = useState(true)
  const [isMenuPositionSaving, setIsMenuPositionSaving] = useState(false)
  const { current: selectedTheme, setTheme } = useDarkMode()
  const menuPositionSelectId = useId()
  const themeSelectId = useId()

  const handleSignOut = async () => {
    await disconnectAsync()
    navigate('/')
  }

  useEffect(() => {
    let isMounted = true

    const loadPosition = async () => {
      const storedPosition = await getContentMenuPosition()
      if (isMounted) {
        setContentMenuPositionState(storedPosition)
        setIsMenuPositionLoading(false)
      }
    }

    void loadPosition()

    return () => {
      isMounted = false
    }
  }, [])

  const handleContentMenuPositionChange = async (event: ChangeEvent<HTMLSelectElement>) => {
    const nextPosition = event.target.value as ContentMenuPosition
    setContentMenuPositionState(nextPosition)
    setIsMenuPositionSaving(true)
    try {
      await setContentMenuPosition(nextPosition)
    } finally {
      setIsMenuPositionSaving(false)
    }
  }

  const handleThemeChange = (event: ChangeEvent<HTMLSelectElement>) => {
    const nextTheme = event.target.value as ThemePreference
    setTheme(nextTheme)
  }

  useEffect(() => {
    const fetchName = async () => {
      if (!address) return
      const name = await getName({ address, chain: base })
      setUsername(name)
    }
    fetchName()
  }, [address])

  return (
    <div>
      <MenuNav />
      <div className="mt-6">
        <div className="flex flex-col items-center justify-center gap-2">
          <UserInfo />
          <ul className="menu-list">
            <li className='flex w-full items-center justify-between gap-2 px-4 font-bold'>
              <span className="flex items-center gap-1.5"><TextIndentIcon size={22} weight="regular" />Menu Position</span>
              <select
                id={menuPositionSelectId}
                className="bg-transparent text-right"
                value={contentMenuPosition}
                onChange={handleContentMenuPositionChange}
                disabled={isMenuPositionLoading || isMenuPositionSaving}
              >
                <option value="top-right">Top right (default)</option>
                <option value="top-left">Top left</option>
                <option value="bottom-right">Bottom right</option>
                <option value="bottom-left">Bottom left</option>
              </select>
              {(isMenuPositionLoading || isMenuPositionSaving) && (
                <p className="text-moderate text-xs">{isMenuPositionLoading ? 'Loading…' : 'Saving…'}</p>
              )}
            </li>
            <li className='flex w-full items-center justify-between gap-2 px-4 font-bold'>
              <span className="flex items-center gap-1.5"><MoonIcon size={22} weight="duotone" />Theme</span>
              <select
                id={themeSelectId}
                className="bg-transparent text-right"
                value={selectedTheme}
                onChange={handleThemeChange}
              >
                {OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </li>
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
                <span className="flex items-center gap-1.5"><UserSquareIcon size={24} weight="duotone" />My Page</span>
                <ArrowUpRightIcon size={20} className="text-moderate" />
              </button>
            </li>
            <li>
              <button type="button" onClick={handleSignOut}>
                <span className="flex items-center gap-1.5">
                  <SignOutIcon size={22} weight="regular" />Signout</span>
              </button>
            </li>
          </ul>
        </div>
      </div>
    </div>
  )
}
