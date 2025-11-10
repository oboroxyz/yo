import { useEffect, useMemo, useState } from 'react'

import { normalizeSearchQuery } from '@yo-box/libs/utils/search'

interface UseDebouncedSearchOptions {
  minLength?: number
  delay?: number
}

export function useDebouncedSearch(
  initialValue = '',
  options?: UseDebouncedSearchOptions
) {
  const { minLength = 3, delay = 450 } = options || {}

  const [searchTerm, setSearchTerm] = useState(initialValue)
  const sanitizedSearch = useMemo(
    () => normalizeSearchQuery(searchTerm, minLength),
    [searchTerm, minLength]
  )

  const [debouncedSearch, setDebouncedSearch] = useState(sanitizedSearch)

  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedSearch(sanitizedSearch)
    }, delay)

    return () => {
      clearTimeout(handler)
    }
  }, [sanitizedSearch, delay])

  return {
    searchTerm,
    setSearchTerm,
    debouncedSearch,
    sanitizedSearch
  }
}
