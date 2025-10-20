import { useQuery } from '@tanstack/react-query'
import { BOOKMARK_SCHEMA_UID } from '@yo-box/libs/utils/eas'
import {
  AttestationsQuery,
  type AttestationsResponse,
  type EASDataField,
  type TransformedAttestation
} from '@yo-box/libs/utils/queries'
import { request } from 'graphql-request'

interface UseBookmarksOptions {
  url?: string
  attester?: string
  includeRevoked?: boolean
}

export default function useBookmarks(options?: UseBookmarksOptions) {
  const { url, attester, includeRevoked = false } = options || {}

  const { data, isLoading, isError } = useQuery({
    queryKey: [BOOKMARK_SCHEMA_UID, { url, attester, includeRevoked }],
    queryFn: async () => {
      const res = await request<AttestationsResponse>(
        'https://base-sepolia.easscan.org/graphql',
        AttestationsQuery,
        {
          schemaId: BOOKMARK_SCHEMA_UID,
          url: url || undefined,
          attester: attester || undefined,
          revoked: includeRevoked ? undefined : false
        }
      )

      if (res?.attestations) {
        const transformedAttestations = res.attestations.map((attestation): TransformedAttestation => {
          let decodedData: Record<string, string | number | boolean> | null = null

          if (attestation.decodedDataJson) {
            try {
              const parsed: EASDataField[] = JSON.parse(attestation.decodedDataJson)
              // Transform array format to object format
              decodedData = parsed.reduce(
                (acc, field) => {
                  acc[field.name] = field.value.value
                  return acc
                },
                {} as Record<string, string | number | boolean>
              )
            } catch (error) {
              console.error('Failed to parse decodedDataJson:', error)
              decodedData = null
            }
          }

          return {
            ...attestation,
            dataJson: decodedData
          }
        })

        return {
          attestations: transformedAttestations
        }
      }

      return res
    }
  })

  return {
    data,
    isLoading,
    isError
  }
}
