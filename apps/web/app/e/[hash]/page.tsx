'use server'
import type { HybridClip } from '@yo-box/extension/components/Clip'
import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import EntriesList from './EntriesList'

type Props = {
  params: Promise<{ hash: string }>
}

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

async function fetchEntryClips(
  hash: string,
  page: number,
  limit: number
): Promise<ApiResponse['data'] | null> {
  try {
    const offset = (page - 1) * limit
    const response = await fetch(
      `${API_BASE_URL}/v1/clips/entries/${hash}?limit=${limit}&offset=${offset}`,
      {
        cache: 'no-store'
      }
    )

    if (!response.ok) {
      return null
    }

    const result: ApiResponse = await response.json()
    return result.success ? result.data : null
  } catch (error) {
    console.error('Failed to fetch entry clips:', error)
    return null
  }
}

export const generateMetadata = async ({ params }: Props): Promise<Metadata> => {
  const { hash } = await params

  const limit = 20
  const data = await fetchEntryClips(hash, 1, limit)

  if (!data || !data.urlEntry) {
    return {
      title: '[yo!] Entry not found'
    }
  }

  const title = data.urlEntry.title || data.urlEntry.url
  const description =
    data.urlEntry.description ||
    `${data.clips.length} ${data.clips.length === 1 ? 'person has' : 'people have'} clipped this URL`

  return {
    title: `[yo!] ${title}`,
    description,
    openGraph: {
      title,
      description,
      images: data.urlEntry.image ? [data.urlEntry.image] : undefined
    }
  }
}

export default async function EntriesPage({ params }: Props) {
  const { hash } = await params

  const limit = 20
  const data = await fetchEntryClips(hash, 1, limit)

  if (!data || !data.urlEntry) {
    notFound()
  }

  if (data.clips.length === 0) {
    return (
      <div className="p-4">
        <h1 className="mb-4 font-bold text-xl">No clips found</h1>
        <p className="text-gray-600">No one has clipped this URL yet.</p>
      </div>
    )
  }

  return (
    <div className="py-16">
      <header className="border-b">
        <a href={data.clips[0].url} target="_blank" rel="noreferrer">
          <div className="flex gap-6 px-3 py-4">
            {data.clips[0].meta?.image && (
              <div className="aspect-square w-24 flex-shrink-0 overflow-hidden rounded-lg">
                <img
                  src={data.clips[0]?.meta.image}
                  alt={data.clips[0]?.meta.title || 'Clip preview'}
                  className="h-full w-full object-cover"
                />
              </div>
            )}
            <div className="flex-1">
              <h1 className="inline-flex items-center gap-1.5 font-bold text-xl">
                {data.clips[0].meta?.favicon && (
                  <img src={data.clips[0].meta.favicon} alt="*" className="h-4 w-4" />
                )}
                <span>{data.clips[0].meta?.title || data.clips[0].url}</span>
              </h1>
              {data.clips[0].meta?.description && (
                <p className="px-0.5 text-moderate text-sm">{data.clips[0].meta.description}</p>
              )}
            </div>
          </div>
        </a>
      </header>
      <EntriesList hash={hash} initialClips={data.clips} initialPage={1} limit={limit} />
    </div>
  )
}
