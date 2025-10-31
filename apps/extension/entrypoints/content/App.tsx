import '@/assets/content.css'
import { CaretLeftIcon, FolderSimplePlusIcon, HouseSimpleIcon } from '@phosphor-icons/react'
import { useEffect, useState } from 'react'
import { browser } from 'wxt/browser'

import {
  type ContentMenuPosition,
  contentMenuStorageArea,
  contentMenuStorageKey,
  getContentMenuPosition
} from '@/lib/preferences'

const MENU = [
  { title: 'Add', icon: <FolderSimplePlusIcon weight="bold" size={22} />, route: '/add' },
  { title: 'Home', icon: <HouseSimpleIcon weight="bold" size={22} />, route: '/home' }
]

export default function ContentMenu() {
  const [position, setPosition] = useState<ContentMenuPosition>('top-right')

  useEffect(() => {
    let isMounted = true

    const loadPosition = async () => {
      const storedPosition = await getContentMenuPosition()
      if (isMounted) {
        setPosition(storedPosition)
      }
    }

    const handleStorageChange = (
      changes: Record<string, browser.storage.StorageChange>,
      areaName: string
    ) => {
      if (areaName !== contentMenuStorageArea) {
        return
      }

      if (Object.hasOwn(changes, contentMenuStorageKey)) {
        void loadPosition()
      }
    }

    void loadPosition()
    browser.storage.onChanged.addListener(handleStorageChange)

    return () => {
      isMounted = false
      browser.storage.onChanged.removeListener(handleStorageChange)
    }
  }, [])

  const [verticalPosition, horizontalPosition] = position.split('-') as ['top' | 'bottom', 'left' | 'right']
  const menuClassName = `content-menu content-menu--${position} content-menu--${verticalPosition} content-menu--${horizontalPosition}`

  return (
    <ul className={menuClassName}>
      <div className="content-menu__toggle">
        <CaretLeftIcon weight="bold" size={12} className="content-menu__icon" />
      </div>
      {MENU.map((item) => (
        <li className="content-menu__list-item" key={item.title}>
          <button
            type="button"
            className="content-menu__button"
            onClick={() => {
              void browser.runtime.sendMessage({ type: 'sidepanel:open', route: item.route })
            }}
          >
            {item.icon}
          </button>
        </li>
      ))}
    </ul>
  )
}
