import type { HybridClip } from '@yo-box/extension/components/Clip'
import { normalizeSearchQuery } from '@yo-box/libs/utils/search'
import { type NextRequest, NextResponse } from 'next/server'

interface ApiResponse {
  success: boolean
  data: HybridClip[]
  error?: string
}

const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:8787'

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams
  const uid = searchParams.get('uid')

  if (!uid) {
    return NextResponse.json({ success: false, error: 'Missing uid' }, { status: 400 })
  }

  const page = Number(searchParams.get('p')) || 1
  const limit = Number(searchParams.get('limit')) || 20
  const rawSearch = searchParams.get('q') ?? ''
  const normalizedSearch = normalizeSearchQuery(rawSearch)

  const isAddress = /^0x[a-fA-F0-9]{40}$/.test(uid)
  const params = new URLSearchParams({
    limit: String(limit),
    offset: String((page - 1) * limit)
  })
  params.set(isAddress ? 'userAddress' : 'ensName', uid)

  if (normalizedSearch) {
    params.set('search', normalizedSearch)
  }

  try {
    const response = await fetch(`${API_BASE_URL}/v1/clips?${params.toString()}`, {
      cache: 'no-store'
    })

    const result: ApiResponse = await response.json()
    if (!response.ok) {
      return NextResponse.json(result, { status: response.status })
    }

    return NextResponse.json(result)
  } catch (error) {
    console.error('Failed to fetch user clips:', error)
    return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 })
  }
}
