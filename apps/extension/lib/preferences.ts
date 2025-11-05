const STORAGE_AREA: 'sync' | 'local' = 'sync'
const CONTENT_MENU_POSITION_KEY = 'contentMenuPosition'
const THEME_PREFERENCE_KEY = 'themePreference'

export type ContentMenuPosition = 'top-right' | 'top-left' | 'bottom-right' | 'bottom-left'
export type ThemePreference = 'light' | 'dark' | 'system'

const DEFAULT_CONTENT_MENU_POSITION: ContentMenuPosition = 'top-right'
export const DEFAULT_THEME_PREFERENCE: ThemePreference = 'system'

function isContentMenuPosition(value: unknown): value is ContentMenuPosition {
  return value === 'top-right' || value === 'top-left' || value === 'bottom-right' || value === 'bottom-left'
}

export function isThemePreference(value: unknown): value is ThemePreference {
  return value === 'light' || value === 'dark' || value === 'system'
}

type BrowserStorageArea = {
  get: (keys?: string | string[] | Record<string, unknown> | null) => Promise<Record<string, unknown>>
  set: (items: Record<string, unknown>) => Promise<void>
}

function getBrowserStorageArea(): BrowserStorageArea | null {
  const browserApi = (globalThis as unknown as { browser?: { storage?: Record<string, BrowserStorageArea> } }).browser
  const storageArea = browserApi?.storage?.[STORAGE_AREA]
  if (storageArea) {
    return storageArea
  }

  const chromeApi = (globalThis as unknown as { chrome?: { storage?: Record<string, any>; runtime?: { lastError?: Error } } }).chrome
  const chromeStorageArea = chromeApi?.storage?.[STORAGE_AREA]
  if (chromeStorageArea) {
    return {
      get: (keys) =>
        new Promise((resolve, reject) => {
          chromeStorageArea.get(keys ?? null, (result: Record<string, unknown>) => {
            if (chromeApi?.runtime?.lastError) {
              reject(chromeApi.runtime.lastError)
            } else {
              resolve(result ?? {})
            }
          })
        }),
      set: (items) =>
        new Promise((resolve, reject) => {
          chromeStorageArea.set(items, () => {
            if (chromeApi?.runtime?.lastError) {
              reject(chromeApi.runtime.lastError)
            } else {
              resolve()
            }
          })
        })
    }
  }

  return null
}

function getLocalStorage(): Storage | null {
  if (typeof window === 'undefined') {
    return null
  }

  try {
    return window.localStorage
  } catch (error) {
    console.warn('Local storage unavailable', error)
    return null
  }
}

export async function getContentMenuPosition(): Promise<ContentMenuPosition> {
  try {
    const storage = getBrowserStorageArea()
    if (storage) {
      const result = await storage.get(CONTENT_MENU_POSITION_KEY)
      const stored = result?.[CONTENT_MENU_POSITION_KEY]
      if (isContentMenuPosition(stored)) {
        return stored
      }
    } else {
      const local = getLocalStorage()
      if (local) {
        const stored = local.getItem(CONTENT_MENU_POSITION_KEY)
        if (isContentMenuPosition(stored)) {
          return stored
        }
      }
    }
  } catch (error) {
    console.warn('Failed to read content menu position from storage', error)
  }

  return DEFAULT_CONTENT_MENU_POSITION
}

export async function setContentMenuPosition(position: ContentMenuPosition) {
  const storage = getBrowserStorageArea()
  if (storage) {
    await storage.set({ [CONTENT_MENU_POSITION_KEY]: position })
    return
  }

  const local = getLocalStorage()
  if (local) {
    local.setItem(CONTENT_MENU_POSITION_KEY, position)
  }
}

export const contentMenuStorageKey = CONTENT_MENU_POSITION_KEY
export const contentMenuStorageArea = STORAGE_AREA

export async function getThemePreference(): Promise<ThemePreference> {
  try {
    const storage = getBrowserStorageArea()
    if (storage) {
      const result = await storage.get(THEME_PREFERENCE_KEY)
      const stored = result?.[THEME_PREFERENCE_KEY]
      if (isThemePreference(stored)) {
        return stored
      }
    } else {
      const local = getLocalStorage()
      if (local) {
        const stored = local.getItem(THEME_PREFERENCE_KEY)
        if (isThemePreference(stored)) {
          return stored
        }
      }
    }
  } catch (error) {
    console.warn('Failed to read theme preference from storage', error)
  }

  return DEFAULT_THEME_PREFERENCE
}

export async function setThemePreference(theme: ThemePreference) {
  const storage = getBrowserStorageArea()
  if (storage) {
    await storage.set({ [THEME_PREFERENCE_KEY]: theme })
    return
  }

  const local = getLocalStorage()
  if (local) {
    local.setItem(THEME_PREFERENCE_KEY, theme)
  }
}

export const themePreferenceStorageKey = THEME_PREFERENCE_KEY
export const themePreferenceStorageArea = STORAGE_AREA
