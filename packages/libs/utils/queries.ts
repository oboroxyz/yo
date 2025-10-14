import { gql } from 'graphql-request'

export const AttestationsQuery = gql`
  query Attestations($schemaId: String!, $url: String, $attester: String, $revoked: Boolean) {
    attestations(where: {
      schemaId: { equals: $schemaId }
      decodedDataJson: { contains: $url }
      attester: { equals: $attester }
      revoked: { equals: $revoked }
    },
      orderBy: [{ timeCreated: desc }]
    ) {
      attester
      data
      id
      decodedDataJson
      recipient
      time
      timeCreated
      expirationTime
      revocationTime
      refUID
      revocable
      revoked
      txid
      schemaId
      ipfsHash
      isOffchain
    }
  }
`

export const AttestationQuery = gql`
  query Attestation($id: String!) {
    attestation(where: { id: $id }) {
      attester
      data
      id
      decodedDataJson
      recipient
      time
      timeCreated
      expirationTime
      revocationTime
      refUID
      revocable
      revoked
      txid
      schemaId
      ipfsHash
      isOffchain
    }
  }
`

export interface EASDataField {
  name: string
  type: string
  signature: string
  value: {
    name: string
    type: string
    value: string | number | boolean
  }
}

export interface Attestation {
  attester: string
  data: string
  id: string
  decodedDataJson: string
  dataJson?: Record<string, string | number | boolean> | null
  recipient: string
  time: number
  timeCreated: number
  expirationTime: number
  revocationTime: number
  refUID: string
  revocable: boolean
  revoked: boolean
  txid: string
  schemaId: string
  ipfsHash: string
  isOffchain: boolean
}

export interface AttestationsResponse {
  attestations: Attestation[]
}

export interface TransformedAttestation extends Attestation {
  dataJson: Record<string, string | number | boolean> | null
}
