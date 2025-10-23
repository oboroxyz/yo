import { NextRequest, NextResponse } from 'next/server'
import type { HybridClip } from '@yo-box/extension/components/Clip'

interface ApiResponse {
  success: boolean
  data: HybridClip[]
}

const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:8787'

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams
  const uid = searchParams.get('uid')
  const page = Number(searchParams.get('p')) || 1
  const limit = 20

  if (!uid) {
    return NextResponse.json(
      { success: false, error: 'uid parameter is required' },
      { status: 400 }
    )
  }

  try {
    const offset = (page - 1) * limit
    const response = await fetch(
      `${API_BASE_URL}/api/clips?ensName=${encodeURIComponent(uid)}&limit=${limit}&offset=${offset}`,
      {
        cache: 'no-store'
      }
    )

    if (!response.ok) {
      return NextResponse.json(
        { success: false, error: 'Failed to fetch clips' },
        { status: response.status }
      )
    }

    const result: ApiResponse = await response.json()
    return NextResponse.json(result)
  } catch (error) {
    console.error('Failed to fetch user clips:', error)
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    )
  }
}
