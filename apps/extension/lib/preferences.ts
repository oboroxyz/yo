import { browser } from 'wxt/browser'

const STORAGE_AREA: 'sync' | 'local' = 'sync'
const CONTENT_MENU_POSITION_KEY = 'contentMenuPosition'

export type ContentMenuPosition = 'top-right' | 'top-left' | 'bottom-right' | 'bottom-left'

const DEFAULT_CONTENT_MENU_POSITION: ContentMenuPosition = 'top-right'

function isContentMenuPosition(value: unknown): value is ContentMenuPosition {
  return value === 'top-right' || value === 'top-left' || value === 'bottom-right' || value === 'bottom-left'
}

export async function getContentMenuPosition(): Promise<ContentMenuPosition> {
  try {
    const storage = STORAGE_AREA === 'sync' ? browser.storage.sync : browser.storage.local
    const result = await storage.get(CONTENT_MENU_POSITION_KEY)
    const stored = result?.[CONTENT_MENU_POSITION_KEY]
    if (isContentMenuPosition(stored)) {
      return stored
    }
  } catch (error) {
    console.warn('Failed to read content menu position from storage', error)
  }

  return DEFAULT_CONTENT_MENU_POSITION
}

export async function setContentMenuPosition(position: ContentMenuPosition) {
  const storage = STORAGE_AREA === 'sync' ? browser.storage.sync : browser.storage.local
  await storage.set({ [CONTENT_MENU_POSITION_KEY]: position })
}

export const contentMenuStorageKey = CONTENT_MENU_POSITION_KEY
export const contentMenuStorageArea = STORAGE_AREA
