import { NextRequest, NextResponse } from 'next/server'
import type { HybridClip } from '@yo-box/extension/components/Clip'

interface ApiResponse {
  success: boolean
  data: {
    clips: HybridClip[]
    urlEntry: {
      url: string
      normalizedUrl: string
      domain: string
      title: string | null
      description: string | null
      image: string | null
      favicon: string | null
    }
  }
}

const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:8787'

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ hash: string }> }
) {
  const { hash } = await params
  const searchParams = request.nextUrl.searchParams
  const page = Number(searchParams.get('p')) || 1
  const limit = 20

  try {
    const offset = (page - 1) * limit
    const response = await fetch(
      `${API_BASE_URL}/api/clips/entries/${hash}?limit=${limit}&offset=${offset}`,
      {
        cache: 'no-store'
      }
    )

    if (!response.ok) {
      return NextResponse.json(
        { success: false, error: 'Failed to fetch entry clips' },
        { status: response.status }
      )
    }

    const result: ApiResponse = await response.json()

    // Return only clips for cumulative loading
    return NextResponse.json({
      success: true,
      data: result.data.clips
    })
  } catch (error) {
    console.error('Failed to fetch entry clips:', error)
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    )
  }
}
