'use server'
import type { HybridClip } from '@yo-box/extension/components/Clip'
import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { normalizeSearchQuery } from '@yo-box/libs/utils/search'
import UserPage from './user'

type Props = {
  params: Promise<{ uid: string }>
  searchParams: Promise<{ p?: string; q?: string }>
}

interface ApiResponse {
  success: boolean
  data: HybridClip[]
}

const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:8787'

async function fetchUserClips(uid: string, page = 1, limit = 20, search?: string): Promise<HybridClip[]> {
  try {
    const isAddress = /^0x[a-fA-F0-9]{40}$/.test(uid)
    const params = new URLSearchParams({
      limit: String(limit),
      offset: String((page - 1) * limit)
    })
    params.set(isAddress ? 'userAddress' : 'ensName', uid)

    if (search && search.length > 0) {
      params.set('search', search)
    }

    const response = await fetch(`${API_BASE_URL}/v1/clips?${params.toString()}`, {
      cache: 'no-store'
    })

    if (!response.ok) {
      console.error('Failed to fetch clips:', response.statusText)
      return []
    }

    const result: ApiResponse = await response.json()
    return result.success ? result.data : []
  } catch (error) {
    console.error('Failed to fetch user clips:', error)
    return []
  }
}

export const generateMetadata = async ({ params }: Props): Promise<Metadata> => {
  const { uid } = await params
  return {
    title: `${uid || 'someone'} on yo!`
  }
}

export default async function User({ params, searchParams }: Props) {
  const { uid } = await params
  const search = await searchParams
  const page = Number(search.p) || 1
  const rawQuery = search.q ?? ''
  const normalizedSearch = normalizeSearchQuery(rawQuery)
  const limit = 20

  // Only accept ENS names
  const isEnsName = /^[a-zA-Z0-9-]{3,}\.(base\.eth|eth)$/.test(uid)

  if (!isEnsName) {
    notFound()
  }

  // Fetch clips server-side (backend resolves ENS to address internally)
  const clips = await fetchUserClips(uid, page, limit, normalizedSearch || undefined)

  // Extract address from first clip's attester field
  // All clips from same user will have same attester address
  let address = clips.length > 0 ? clips[0].attester : null

  if (!address && normalizedSearch) {
    const fallback = await fetchUserClips(uid, 1, 1)
    address = fallback.length > 0 ? fallback[0].attester : null
  }

  if (!address) {
    notFound()
  }

  return (
    <div className="container mx-auto max-w-screen-xs">
      <UserPage
        params={{ uid, address: address as `0x${string}` }}
        initialClips={clips}
        page={page}
        limit={limit}
        initialSearchTerm={rawQuery}
      />
    </div>
  )
}
