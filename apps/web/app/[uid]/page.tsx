'use server'
import type { HybridClip } from '@yo-box/extension/components/Clip'
import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import UserPage from './user'

type Props = {
  params: Promise<{ uid: string }>
  searchParams: Promise<{ p?: string }>
}

interface ApiResponse {
  success: boolean
  data: HybridClip[]
}

const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:8787'

async function fetchUserClips(uid: string, page = 1, limit = 20): Promise<HybridClip[]> {
  try {
    // Check if uid is an address or ENS name
    const isAddress = /^0x[a-fA-F0-9]{40}$/.test(uid)
    const queryParam = isAddress ? `userAddress=${uid}` : `ensName=${uid}`
    const offset = (page - 1) * limit

    const response = await fetch(
      `${API_BASE_URL}/api/clips?${queryParam}&limit=${limit}&offset=${offset}`,
      {
        cache: 'no-store'
      }
    )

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
  const limit = 20

  // Only accept ENS names
  const isEnsName = /^[a-zA-Z0-9-]{3,}\.(base\.eth|eth)$/.test(uid)

  if (!isEnsName) {
    notFound()
  }

  // Fetch clips server-side (backend resolves ENS to address internally)
  const clips = await fetchUserClips(uid, page, limit)

  // Extract address from first clip's attester field
  // All clips from same user will have same attester address
  const address = clips.length > 0 ? clips[0].attester : null

  if (!address) {
    notFound()
  }

  return (
    <div className="container mx-auto min-w-screen-sm">
      <UserPage
        params={{ uid, address: address as `0x${string}` }}
        initialClips={clips}
        page={page}
        limit={limit}
      />
    </div>
  )
}
