'use server'
import Clip, { type HybridClip } from '@yo-box/extension/components/Clip'
import Ready from './Ready'
import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { generateMetadata as generateRootMetadata } from '../../layout'

type Props = {
  params: Promise<{ uid: string }>
}

interface ApiResponse {
  success: boolean
  data: HybridClip
}

const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:8787'

async function fetchClip(attestationId: string): Promise<HybridClip | null> {
  console.log('Fetching clip for attestationId:', attestationId, API_BASE_URL)
  try {
    const response = await fetch(`${API_BASE_URL}/v1/clips?attestationId=${attestationId}`, {
      cache: 'no-store'
    })

    if (!response.ok) {
      return null
    }

    const result: ApiResponse = await response.json()
    return result.success ? result.data : null
  } catch (error) {
    console.error('Failed to fetch clip:', error)
    return null
  }
}

export const generateMetadata = async ({ params }: Props): Promise<Metadata> => {
  const { uid } = await params
  const clip = await fetchClip(uid)

  if (!clip) {
    return {
      title: '[yo!] Clip not found'
    }
  }

  const displayId = uid?.startsWith('0x') ? `${uid.slice(0, 6)}...${uid.slice(-4)}` : uid
  const title = clip.meta?.title || clip.url
  const description = clip.comment || clip.meta?.description || `View clip ${displayId} on yo!`
  const image = clip.meta?.image

  return {
    ...await generateRootMetadata(),
    title: `[yo!] ${title}`,
    description,
    openGraph: {
      title,
      description,
      images: image ? [image] : undefined
    },
    other: {
      "fc:miniapp": JSON.stringify({
        version: "1",
        imageUrl: image || undefined,
        button: {
          title: `View clip on yo!`,
          action: {
            type: "launch_frame",
            url: `${process.env.NEXT_PUBLIC_URL}/p/${uid}`,
          }
        }
      })
    }
  }
}

export default async function ClipPage({ params }: Props) {
  const { uid } = await params

  // Check if uid is a valid EAS attestation UID (hex string)
  const isValidEasUid = /^0x[a-fA-F0-9]{64}$/.test(uid)

  if (!isValidEasUid) {
    notFound()
  }

  // Fetch clip data
  const clip = await fetchClip(uid)

  if (!clip) {
    notFound()
  }

  return <><Ready /><Clip clip={clip} /></>
}
