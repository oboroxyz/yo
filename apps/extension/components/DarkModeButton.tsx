'use client'
import { Menu } from '@base-ui-components/react/menu'
import { LaptopIcon, MoonIcon, SunDimIcon } from '@phosphor-icons/react'
import type { ReactNode } from 'react'

import { useDarkMode } from '@/hooks/useDarkMode'
import type { ThemePreference } from '@/lib/preferences'

type ThemeOption = {
  label: string
  value: ThemePreference
  icon: ReactNode
}

export const OPTIONS: ThemeOption[] = [
  {
    label: 'Light',
    value: 'light',
    icon: <SunDimIcon size={24} weight="bold" />
  },
  {
    label: 'Dark',
    value: 'dark',
    icon: <MoonIcon size={24} weight="bold" />
  },
  {
    label: 'System',
    value: 'system',
    icon: <LaptopIcon size={24} weight="bold" />
  }
]

export default function DarkModeMenu() {
  const { isDark, setTheme } = useDarkMode()

  return (
    <Menu.Root>
      <Menu.Trigger className="fixed top-4 right-5">
        <div className="flex cursor-pointer items-center justify-center rounded-full bg-gray-400/20 p-2">
          {isDark ? OPTIONS[1].icon : OPTIONS[0].icon}
        </div>
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner className="outline-none" align="end" sideOffset={8}>
          <Menu.Popup className="z-50 flex min-w-30 flex-col gap-1 shadow-xl">
            {OPTIONS.map((option) => (
              <Menu.Item key={option.value} className="w-full">
                <button
                  type="button"
                  className="flex w-full cursor-pointer items-center justify-between gap-2 px-4 py-1.5 text-sm hover:bg-gray-400/20"
                  onClick={() => setTheme(option.value)}
                >
                  {option.icon}
                  {option.label}
                </button>
              </Menu.Item>
            ))}
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  )
}
