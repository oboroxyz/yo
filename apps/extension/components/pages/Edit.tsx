import { useEffect, useMemo, useState } from 'react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router'

import type { HybridClip } from '@/components/Clip'
import ClipForm from '@/components/ClipForm'
import MenuNav from '@/components/Menunav'
import { fetchClipByAttestationId } from '@/lib/api'

interface EditLocationState {
  clip?: HybridClip
}

export default function EditPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const locationState = location.state as EditLocationState | undefined
  const [searchParams] = useSearchParams()
  const uid = searchParams.get('uid') as `0x${string}` | null

  const initialClip = useMemo(() => locationState?.clip ?? null, [locationState?.clip])
  const [clip, setClip] = useState<HybridClip | null>(initialClip)
  const [isLoading, setIsLoading] = useState(!initialClip && !!uid)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!initialClip && !uid) {
      navigate('/home', { replace: true })
    }
  }, [initialClip, uid, navigate])

  useEffect(() => {
    if (initialClip || !uid) {
      return
    }

    let isCancelled = false

    const loadClip = async () => {
      try {
        setIsLoading(true)
        const fetchedClip = await fetchClipByAttestationId(uid)
        if (!isCancelled) {
          setClip(fetchedClip)
          setError(null)
        }
      } catch (err) {
        if (!isCancelled) {
          setError(err instanceof Error ? err.message : 'Failed to load clip')
        }
      } finally {
        if (!isCancelled) {
          setIsLoading(false)
        }
      }
    }

    void loadClip()

    return () => {
      isCancelled = true
    }
  }, [initialClip, uid])

  if (!uid) {
    return (
      <div className="p-6 text-sm">
        <p className="font-semibold">Clip not found.</p>
        <p className="mt-2 text-moderate">Please select a clip from your list to edit.</p>
        <Link to="/home" className='mt-4 inline-block font-semibold text-sm underline'>
          Back to Home
        </Link>
      </div>
    )
  }

  if (isLoading) {
    return (
      <div className="p-6 text-sm">
        <p className="font-semibold">Loading clip…</p>
      </div>
    )
  }

  if (error || !clip) {
    return (
      <div className="p-6 text-sm">
        <p className="font-semibold">Unable to load clip.</p>
        {error && <p className="mt-2 text-moderate">{error}</p>}
        <Link to="/home" className='mt-4 inline-block font-semibold text-sm underline'>
          Back to Home
        </Link>
      </div>
    )
  }

  return (
    <div>
      <MenuNav />
      <div className="pt-4">
        <TabInfo clip={clip} />
        <hr />
        <ClipForm mode="edit" clip={clip} onSuccess={() => navigate('/home', { replace: true })} />
      </div>
    </div>
  )
}
