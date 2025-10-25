import { toastManager } from '@/components/ui/Toast'
import { useEthersSigner } from '@/hooks/useEthersSigner'
import { createClip as createClipBackend } from '@/lib/api'
import { attestClip } from '@/lib/eas'
import { formatClipCast, openWarpcastComposer } from '@/lib/farcaster'
import { extractHashtags } from '@/lib/hashtag'
import { zodResolver } from '@hookform/resolvers/zod'
import { ChatTextIcon, PlusIcon, ShareNetworkIcon, TagSimpleIcon } from '@phosphor-icons/react'
import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { baseSepolia } from 'viem/chains'
import { useAccount, useSwitchChain } from 'wagmi'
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
  const { address, chain } = useAccount()
  const { switchChain } = useSwitchChain()

  // State for detected hashtags from comment
  const [detectedHashtags, setDetectedHashtags] = useState<string[]>([])

  useEffect(() => {
    browser.tabs.query({ active: true, currentWindow: true }).then((tabs) => {
      setValue('url', tabs?.[0]?.url ?? '')
    })
  }, [setValue])

  // Update hidden tags field when detected hashtags change
  useEffect(() => {
    setValue('tags', detectedHashtags.join(','))
  }, [detectedHashtags, setValue])

  // Detect hashtags from comment (debounced)
  const comment = watch('comment')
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
    console.log('onSubmit:::::', signer, data, address, chain)
    try {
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

      // Step 1: Create on-chain attestation
      const attestId = await attestClip(signer, data.url, data?.comment ?? '', finalTags)
      console.log('attestId---', attestId)

      // Step 2: Create clip data in backend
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
        const embedUrl = `https://yo.box//p/${attestId}`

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
      {detectedHashtags.length > 0 && (
        <div className="flex items-center">
          <label htmlFor="tags">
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
      <div>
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
