import { Avatar, Name } from '@coinbase/onchainkit/identity'
import { zodResolver } from '@hookform/resolvers/zod'
import {
  ChatTextIcon,
  PencilSimpleIcon,
  PlusIcon,
  TagSimpleIcon,
  TrashSimpleIcon
} from '@phosphor-icons/react'
import { useEffect, useMemo, useState } from 'react'
import { useForm } from 'react-hook-form'
import { baseSepolia } from 'viem/chains'
import { useAccount, useSwitchChain } from 'wagmi'
import { browser } from 'wxt/browser'
import { z } from 'zod'
import { base } from 'viem/chains'

import { toastManager } from '@/components/ui/Toast'
import type { HybridClip } from '@/components/Clip'
import Share from '@/components/Share'
import { useEthersSigner } from '@/hooks/useEthersSigner'
import { createClip as createClipBackend } from '@/lib/api'
import { attestClip, revokeClip } from '@/lib/eas'
import { extractHashtags } from '@/lib/hashtag'

interface ClipFormProps {
  mode?: 'create' | 'edit'
  clip?: HybridClip | null
  onSuccess?: (attestationId: `0x${string}`) => void
}

export default function ClipForm({ mode = 'create', clip = null, onSuccess }: ClipFormProps) {
  const schema = z.object({
    url: z.string().min(1),
    comment: z.string().max(256).optional(),
    tags: z.string().max(256).optional()
  })
  type Schema = z.infer<typeof schema>

  const isEditMode = mode === 'edit'
  const SubmitIcon = isEditMode ? PencilSimpleIcon : PlusIcon
  const initialTags = useMemo(() => clip?.tags ?? [], [clip?.tags])

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    reset,
    formState: { errors }
  } = useForm<Schema>({
    resolver: zodResolver(schema),
    defaultValues: {
      url: clip?.url ?? '',
      comment: clip?.comment ?? '',
      tags: clip?.tags?.join(',') ?? ''
    }
  })

  const signer = useEthersSigner({ chainId: baseSepolia.id })
  const { address, chain } = useAccount()
  const { switchChain } = useSwitchChain()

  // State for detected hashtags from comment
  const [detectedHashtags, setDetectedHashtags] = useState<string[]>(initialTags)
  // State for attestation ID after clip creation
  const [attestationId, setAttestationId] = useState<`0x${string}` | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)

  useEffect(() => {
    if (isEditMode) {
      reset({
        url: clip?.url ?? '',
        comment: clip?.comment ?? '',
        tags: clip?.tags?.join(',') ?? ''
      })
      setDetectedHashtags(initialTags)
      return
    }

    browser.tabs.query({ active: true, currentWindow: true }).then((tabs) => {
      setValue('url', tabs?.[0]?.url ?? '')
    })
  }, [clip?.comment, clip?.tags, clip?.url, initialTags, isEditMode, reset, setValue])

  // Update hidden tags field when detected hashtags change
  useEffect(() => {
    setValue('tags', detectedHashtags.join(','))
  }, [detectedHashtags, setValue])

  // Watch form fields for Share component
  const comment = watch('comment')

  // Detect hashtags from comment (debounced)
  useEffect(() => {
    const timer = setTimeout(() => {
      if (comment) {
        const hashtags = extractHashtags(comment)
        setDetectedHashtags(hashtags)
      } else {
        setDetectedHashtags([])
      }
    }, 300)

    return () => clearTimeout(timer)
  }, [comment])

  const onSubmit = async (data: Schema) => {
    try {
      setIsSubmitting(true)

      if (chain?.id !== baseSepolia.id) {
        switchChain({ chainId: baseSepolia.id })
      }

      if (!signer || !data?.url) {
        throw new Error('Signer or URL not available')
      }

      if (!address) {
        throw new Error('Wallet not connected')
      }

      // Use detected hashtags from comment
      const finalTags = detectedHashtags.join(',')

      let previousAttestationId: `0x${string}` | undefined

      if (isEditMode) {
        if (!clip?.attestationId) {
          throw new Error('Original attestation not found')
        }

        await revokeClip(signer, clip.attestationId)
        previousAttestationId = clip.attestationId as `0x${string}`
      }

      // Step 1: Create on-chain attestation
      const attestId = await attestClip(signer, data.url, data?.comment ?? '', finalTags, {
        refUID: previousAttestationId
      })

      if (!attestId) {
        throw new Error('Failed to create attestation')
      }

      console.log('attestId---', attestId)
      setAttestationId(attestId)

      // Step 2: Create clip data in backend
      try {
        await createClipBackend(address as string, {
          attestationId: attestId,
          url: data.url,
          comment: data?.comment ?? undefined,
          force: isEditMode ? true : undefined
        })
        console.log('Clip created in backend')
      } catch (backendError) {
        // Log backend error but don't fail the whole operation
        console.error('Failed to create clip in backend:', backendError)
        toastManager.add({
          title: '⚠️ WARNING',
          description: 'On-chain attestation created but backend sync failed'
        })
      }

      toastManager.add({
        title: isEditMode ? '✅ UPDATED' : '✅ ADDED',
        description: `${isEditMode ? 'Updated' : 'Added'} - ${data.url}`
      })

      onSuccess?.(attestId)
    } catch (error) {
      toastManager.add({
        title: '⚠️ FAILED',
        description: error instanceof Error ? error.message : 'Unknown error'
      })
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleDelete = async () => {
    if (!isEditMode || !clip?.attestationId) {
      return
    }

    try {
      setIsDeleting(true)

      if (chain?.id !== baseSepolia.id) {
        switchChain({ chainId: baseSepolia.id })
      }

      if (!signer) {
        throw new Error('Signer not available')
      }

      await revokeClip(signer, clip.attestationId)
      setAttestationId(null)

      toastManager.add({
        title: '✅ DELETED',
        description: `Revoked - ${clip.url}`
      })

      onSuccess?.(clip.attestationId as `0x${string}`)
    } catch (error) {
      toastManager.add({
        title: '⚠️ FAILED',
        description: error instanceof Error ? error.message : 'Unknown error'
      })
    } finally {
      setIsDeleting(false)
    }
  }

  return (
    <form className="p-4" onSubmit={handleSubmit(onSubmit)}>
      <input type="hidden" {...register('url')} />
      <div>
        <div className="flex items-center gap-1.5 mb-1.5">
          <Avatar address={address} chain={base} className="h-4.5 w-4.5 overflow-hidden rounded-full" />
          <Name address={address} chain={base} className="font-bold" />
        </div>
        <textarea className="w-full resize-none mb-0 text-sm" placeholder="Comment something #nice" {...register('comment')} />
      </div>
      {detectedHashtags.length > 0 && (
        <div className="flex items-center gap-1 px-1">
          <label htmlFor="tags" className="text-moderate">
            <TagSimpleIcon size={16} weight="bold" />
          </label>
          <div className="flex flex-wrap gap-1.5 px-0.5">
            {detectedHashtags.map((tag) => (
              <span key={tag} className="text-blue-600">
                #{tag}
              </span>
            ))}
          </div>
        </div>
      )}
      <input type="hidden" {...register('tags')} />
      <div className="mt-4 flex gap-2">
        <button
          type="submit"
          className="btn-outline min-h-10 flex-1 items-center justify-center gap-2 font-bold uppercase"
          disabled={isSubmitting || isDeleting}
        >
          <SubmitIcon size={16} weight="bold" />
          <span>{isEditMode ? 'Update' : 'Add'}</span>
        </button>
        {isEditMode && (
          <button
            type="button"
            className='btn-outline min-h-10 flex-1 items-center justify-center gap-2 font-bold text-red-600 uppercase'
            onClick={handleDelete}
            disabled={isSubmitting || isDeleting}
          >
            <TrashSimpleIcon size={16} weight="bold" />
            <span>Delete</span>
          </button>
        )}
      </div>
      {attestationId && !isDeleting && <Share text={comment} attestationId={attestationId} />}
    </form>
  )
}
