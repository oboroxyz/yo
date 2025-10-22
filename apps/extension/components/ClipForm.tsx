import { toastManager } from '@/components/ui/Toast'
import { useEthersSigner } from '@/hooks/useEthersSigner'
import { createClip as createClipBackend } from '@/lib/api'
import { zodResolver } from '@hookform/resolvers/zod'
import { ChatTextIcon, PlusIcon, ShareNetworkIcon, TagSimpleIcon, XIcon } from '@phosphor-icons/react'
import { attestClip } from '@yo-box/libs/utils/eas'
import { formatClipCast, openWarpcastComposer } from '@yo-box/libs/utils/farcaster'
import { type KeyboardEvent, useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { baseSepolia } from 'viem/chains'
import { useAccount } from 'wagmi'
import { browser } from 'wxt/browser'
import { z } from 'zod'

export default function ClipForm() {
  const schema = z.object({
    url: z.string().min(1),
    comment: z.string().max(256).optional(),
    tags: z.string().max(256).optional(),
    postToFarcaster: z.boolean().optional()
  })
  type Schema = z.infer<typeof schema>

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors }
  } = useForm<Schema>({
    resolver: zodResolver(schema)
  })

  const signer = useEthersSigner({ chainId: baseSepolia.id })
  const { address } = useAccount()

  // State for managing tags as an array
  const [tags, setTags] = useState<string[]>([])
  const [tagInput, setTagInput] = useState('')

  useEffect(() => {
    browser.tabs.query({ active: true, currentWindow: true }).then((tabs) => {
      setValue('url', tabs?.[0]?.url ?? '')
    })
  }, [setValue])

  // Update hidden tags field when tags array changes
  useEffect(() => {
    setValue('tags', tags.join(','))
  }, [tags, setValue])

  const addTag = () => {
    const trimmedTag = tagInput.trim()
    if (trimmedTag && !tags.includes(trimmedTag) && tags.length < 5) {
      setTags([...tags, trimmedTag])
      setTagInput('')
    }
  }

  const removeTag = (tagToRemove: string) => {
    setTags(tags.filter((tag) => tag !== tagToRemove))
  }

  const handleTagKeyPress = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault()
      addTag()
    } else if (e.key === ',' && tagInput.trim()) {
      e.preventDefault()
      addTag()
    }
  }

  const onSubmit = async (data: Schema) => {
    try {
      if (!signer || !data?.url) {
        throw new Error('Signer or URL not available')
      }

      if (!address) {
        throw new Error('Wallet not connected')
      }

      // Step 1: Create on-chain attestation
      const attestId = await attestClip(signer, data.url, data?.comment ?? '', data?.tags ?? '')
      console.log('attestId---', attestId)

      // Step 2: Create clip in backend
      try {
        await createClipBackend(address as string, {
          attestationId: attestId,
          url: data.url,
          comment: data?.comment ?? undefined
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

      // Post to Farcaster if checkbox is checked
      if (data.postToFarcaster && attestId) {
        // Use the EAS attestation UID in the embed URL
        const embedUrl = `${window.location.origin.replace('extension', 'web')}/p/${attestId}`

        const castText = formatClipCast(data.url, data.comment, data.tags)

        // Open Warpcast composer with the Mini App embed URL pointing to the attestation
        openWarpcastComposer(castText, embedUrl)

        toastManager.add({
          title: '📢 POSTING',
          description: 'Opening Warpcast to share your clip attestation'
        })
      }

      toastManager.add({
        title: '✅ ADDED',
        description: `Added - ${data.url}`
      })
    } catch (error) {
      toastManager.add({
        title: '⚠️ FAILED',
        description: error instanceof Error ? error.message : 'Unknown error'
      })
    }
  }

  return (
    <form className="form-inline p-4" onSubmit={handleSubmit(onSubmit)}>
      <input type="hidden" {...register('url')} />
      <div>
        <label htmlFor="comment">
          <ChatTextIcon size={16} weight="bold" className="mt-1" />
        </label>
        <textarea className="w-full resize-none" placeholder="Add comment here" {...register('comment')} />
      </div>
      <div>
        <input type="hidden" {...register('tags')} />
        <label htmlFor="tagInput" className="mb-2 flex items-center gap-2">
          <TagSimpleIcon size={16} weight="bold" />
          <span className="font-medium text-sm">Tags</span>
          <span className="text-gray-500 text-xs">({tags.length}/5)</span>
        </label>

        {/* Display existing tags */}
        {tags.length > 0 && (
          <div className="mb-3 flex flex-wrap gap-2">
            {tags.map((tag, index) => (
              <span
                key={index}
                className="inline-flex items-center gap-1 rounded-full bg-purple-100 px-3 py-1 font-medium text-purple-700 text-sm dark:bg-purple-900 dark:text-purple-300"
              >
                #{tag}
                <button
                  type="button"
                  onClick={() => removeTag(tag)}
                  className="ml-1 rounded-full p-0.5 transition-colors hover:bg-purple-200 dark:hover:bg-purple-800"
                  aria-label={`Remove ${tag} tag`}
                >
                  <XIcon size={12} weight="bold" />
                </button>
              </span>
            ))}
          </div>
        )}

        {/* Tag input */}
        <div className="flex gap-2">
          <input
            type="text"
            id="tagInput"
            value={tagInput}
            onChange={(e) => setTagInput(e.target.value)}
            onKeyDown={handleTagKeyPress}
            placeholder="Type tag and press Enter..."
            className="flex-1 rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-purple-500 focus:ring-2 focus:ring-purple-500 dark:border-gray-600"
            disabled={tags.length >= 5}
          />
          <button
            type="button"
            onClick={addTag}
            disabled={!tagInput.trim() || tags.length >= 5}
            className="rounded-lg bg-purple-600 px-3 py-2 font-medium text-sm text-white transition-colors hover:bg-purple-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            Add
          </button>
        </div>
        <p className="mt-1 text-gray-500 text-xs">Press Enter or comma to add tags. Max 5 tags.</p>
      </div>
      <div className="flex items-center gap-2">
        <label htmlFor="postToFarcaster" className="flex cursor-pointer items-center gap-2">
          {/** biome-ignore lint/correctness/useUniqueElementIds: ok */}
          <input type="checkbox" id="postToFarcaster" {...register('postToFarcaster')} className="h-4 w-4" />
          <span className="flex items-center gap-1 text-sm">
            <ShareNetworkIcon size={16} weight="bold" />
            Post to Farcaster
          </span>
        </label>
      </div>
      <button type="submit" className="btn-main justify-between font-bold uppercase">
        <span>Add</span>
        <PlusIcon size={16} weight="bold" />
      </button>
    </form>
  )
}
