import { useCallback, useEffect, useMemo, useState } from 'react'

import {
  DEFAULT_THEME_PREFERENCE,
  getThemePreference,
  isThemePreference,
  setThemePreference,
  themePreferenceStorageArea,
  themePreferenceStorageKey,
  type ThemePreference
} from '@/lib/preferences'

interface UseDarkModeResult {
  isDark: boolean
  prefersDarkMode: boolean
  current: ThemePreference
  setTheme: (theme: ThemePreference) => void
}

export function useDarkMode(): UseDarkModeResult {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return {
      isDark: false,
      prefersDarkMode: false,
      current: DEFAULT_THEME_PREFERENCE,
      setTheme: () => {}
    }
  }

  const matchMedia = useMemo(() => window.matchMedia('(prefers-color-scheme: dark)'), [])
  const [prefersDarkMode, setPrefersDarkMode] = useState(matchMedia.matches)
  const [theme, setThemeState] = useState<ThemePreference>(DEFAULT_THEME_PREFERENCE)

  const isDark = theme === 'system' ? prefersDarkMode : theme === 'dark'

  const browserApi = useMemo(
    () => (globalThis as unknown as { browser?: { storage?: Record<string, { onChanged?: { addListener: Function; removeListener: Function } }> } }).browser,
    []
  )
  const chromeApi = useMemo(
    () => (globalThis as unknown as { chrome?: { storage?: Record<string, any> } }).chrome,
    []
  )
  const extensionStorageAvailable = useMemo(
    () => Boolean(browserApi?.storage?.[themePreferenceStorageArea] || chromeApi?.storage?.[themePreferenceStorageArea]),
    [browserApi, chromeApi]
  )

  useEffect(() => {
    let isMounted = true

    const loadThemePreference = async () => {
      const stored = await getThemePreference()
      if (isMounted) {
        setThemeState(stored)
      }
    }

    const handleBrowserStorageChange = (
      changes: Record<string, { newValue?: unknown }>,
      areaName: string
    ) => {
      if (areaName !== themePreferenceStorageArea) {
        return
      }

      const change = changes[themePreferenceStorageKey]
      if (!change) {
        return
      }

      if (isThemePreference(change.newValue)) {
        setThemeState(change.newValue)
      } else if (change.newValue === undefined) {
        setThemeState(DEFAULT_THEME_PREFERENCE)
      }
    }

    const handleLocalStorageChange = (event: StorageEvent) => {
      if (event.key !== themePreferenceStorageKey) {
        return
      }

      if (isThemePreference(event.newValue)) {
        setThemeState(event.newValue)
      } else if (event.newValue === null) {
        setThemeState(DEFAULT_THEME_PREFERENCE)
      }
    }

    void loadThemePreference()

    if (extensionStorageAvailable) {
      if (browserApi?.storage?.onChanged) {
        browserApi.storage.onChanged.addListener(handleBrowserStorageChange)

        return () => {
          isMounted = false
          browserApi.storage.onChanged.removeListener(handleBrowserStorageChange)
        }
      }

      if (chromeApi?.storage?.onChanged) {
        chromeApi.storage.onChanged.addListener(handleBrowserStorageChange)

        return () => {
          isMounted = false
          chromeApi.storage.onChanged.removeListener(handleBrowserStorageChange)
        }
      }
    }

    window.addEventListener('storage', handleLocalStorageChange)

    return () => {
      isMounted = false
      window.removeEventListener('storage', handleLocalStorageChange)
    }
  }, [browserApi, chromeApi, extensionStorageAvailable])

  useEffect(() => {
    const handleDarkModePreferredChange = (event: MediaQueryListEvent) => {
      setPrefersDarkMode(event.matches)
    }

    if (typeof matchMedia.addEventListener === 'function') {
      matchMedia.addEventListener('change', handleDarkModePreferredChange)
      return () => {
        matchMedia.removeEventListener('change', handleDarkModePreferredChange)
      }
    }

    matchMedia.addListener(handleDarkModePreferredChange)

    return () => {
      matchMedia.removeListener(handleDarkModePreferredChange)
    }
  }, [matchMedia])

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark)
  }, [isDark])

  const updateTheme = useCallback((nextTheme: ThemePreference) => {
    setThemeState(nextTheme)
    void setThemePreference(nextTheme)
  }, [])

  return {
    isDark,
    prefersDarkMode,
    current: theme,
    setTheme: updateTheme
  }
}
