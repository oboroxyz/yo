import { Avatar, Name } from '@coinbase/onchainkit/identity'
import { ClockIcon, FolderDashedIcon, LinkIcon, SpinnerGapIcon } from '@phosphor-icons/react'
import { formatTimestamp } from '@yo-box/libs/utils/format'
import type { TransformedAttestation } from '@yo-box/libs/utils/queries'
import { base } from 'viem/chains'

export default function BookmarkLists({
  data,
  variant,
  isLoading = true
}: {
  data: TransformedAttestation[]
  variant: 'url' | 'me'
  isLoading?: boolean
}) {
  if (isLoading) {
    return <SpinnerGapIcon size={24} className="mx-auto my-12 animate-spin text-black/50" />
  }

  return data && data.length > 0 ? (
    <ul className="w-full border-black/50 border-t">
      {data?.map((item) => (
        <li key={item.id} className="min-h-10 border-black/50 border-b px-3 py-2 leading-5">
          {variant === 'url' && (
            <div className="flex flex-col space-y-1">
              <div className="flex items-center gap-1">
                <Avatar address={item.attester} chain={base} className="h-4.5 w-4.5" />
                <Name address={item.attester} chain={base} className="font-medium" />
              </div>
              <div className="px-0.5">{item.dataJson?.comment}</div>
              <div className="-mt-1 flex items-center gap-0.5 px-0.5 text-black/70 text-xxs">
                <ClockIcon size={14} className="shrink-0" />
                {formatTimestamp(item.timeCreated)}
              </div>
            </div>
          )}
          {variant === 'me' && (
            <div className="flex flex-col space-y-1">
              <div className="flex items-center gap-1">
                <a
                  href={item?.dataJson?.url as string}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-1 font-medium"
                >
                  <LinkIcon />
                  <span>{item.dataJson?.url}</span>
                </a>
              </div>
              <div className="px-0.5">{item.dataJson?.comment}</div>
              <span className="flex gap-1 text-black/70 text-xxs">
                {!!item.dataJson?.tags &&
                  item.dataJson?.tags.split(',').map((tag: string) => (
                    <span key={tag.trim()} className="rounded-full bg-gray-400/20 px-1.5">
                      {tag.trim()}
                    </span>
                  ))}
              </span>
              <div className="-mt-1 flex items-center gap-0.5 px-0.5 text-black/70 text-xxs">
                <ClockIcon size={14} className="shrink-0" />
                {formatTimestamp(item.timeCreated)}
              </div>
            </div>
          )}
        </li>
      ))}
    </ul>
  ) : (
    <NoBookmark />
  )
}

const NoBookmark = () => (
  <div className="flex items-center justify-center gap-2 px-4 py-10 font-bold text-black/70 text-sm">
    <FolderDashedIcon size={22} weight="bold" />
    No Comments Yet
  </div>
)
