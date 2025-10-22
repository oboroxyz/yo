import { Avatar, Name } from '@coinbase/onchainkit/identity'
import { ClockIcon, FolderDashedIcon, LinkIcon, SpinnerGapIcon } from '@phosphor-icons/react'
import { extractDomain, formatTimestamp } from '@yo-box/libs/utils/format'
import type { TransformedAttestation } from '@yo-box/libs/utils/queries'
import { base } from 'viem/chains'

export default function ClipLists({
  data,
  variant,
  isLoading = true
}: {
  data: TransformedAttestation[]
  variant: 'url' | 'me'
  isLoading?: boolean
}) {
  if (isLoading) {
    return <SpinnerGapIcon size={36} className="mx-auto my-20 animate-spin text-moderate" />
  }

  return data && data.length > 0 ? (
    <ul className="w-full">
      {data?.map((item) => (
        <li key={item.id} className="min-h-14 border-b px-3 py-2.5 leading-5">
          {variant === 'url' && (
            <div className="flex flex-col space-y-1">
              <div className="flex items-center gap-1">
                <Avatar address={item.attester} chain={base} className="h-4.5 w-4.5" />
                <Name address={item.attester} chain={base} className="font-medium" />
              </div>
              <div className="px-0.5">"{item.dataJson?.comment}"</div>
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
              {/* <span className="flex gap-1 text-moderate text-xxs">
                {!!item.dataJson?.tags &&
                  item.dataJson?.tags.split(',').map((tag: string) => (
                    <span key={tag.trim()} className="rounded-full bg-moderate px-2.5 py-px">
                      {tag.trim()}
                    </span>
                  ))}
              </span> */}
              <span className="flex gap-1.5 px-0.5 text-blue-600 text-xs">
                {!!item.dataJson?.tags &&
                  item.dataJson?.tags.split(',').map((tag: string) => (
                    <span key={tag.trim()} className="">
                      #{tag.trim()}
                    </span>
                  ))}
              </span>
              <div className="flex items-center gap-1.5 px-0.5 text-moderate text-xxs">
                <div className='flex items-center gap-0.5'>
                  <ClockIcon size={14} className="shrink-0" />
                  <span>{formatTimestamp(item.timeCreated)}</span>
                </div>
                <span>·</span>
                <div>{extractDomain(item.dataJson?.url as string)}</div>
              </div>
            </div>
          )}
        </li>
      ))}
    </ul>
  ) : (
    <NoClips />
  )
}

const NoClips = () => (
  <div className="flex items-center justify-center gap-2 px-4 py-10 font-bold text-black/70 text-sm">
    <FolderDashedIcon size={24} weight="bold" />
    No Clips Yet
  </div>
)
