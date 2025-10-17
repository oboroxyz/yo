import { NextRequest, NextResponse } from "next/server";
import { EAS, SchemaEncoder } from "@ethereum-attestation-service/eas-sdk";
import { ethers } from "ethers";

type Props = {
  params: Promise<{ uid: string }>;
};

const EAS_CONTRACT_ADDRESS = "0x4200000000000000000000000000000000000021";
const BOOKMARK_SCHEMA_UID = "0x82f0c11a0ce7f9202213b65d62e78f49334263a71275d23f16ea5b806a6e8438";

// GraphQL endpoint for EAS on Base Sepolia
const EAS_GRAPHQL_URL = "https://base-sepolia.easscan.org/graphql";

export async function GET(request: NextRequest, { params }: Props) {
  const { uid } = await params;

  try {
    // Query EAS GraphQL API for attestation data
    const query = `
      query GetAttestation($uid: String!) {
        attestation(where: { id: $uid }) {
          id
          attester
          recipient
          schema {
            id
          }
          time
          expirationTime
          revoked
          data
        }
      }
    `;

    const graphqlResponse = await fetch(EAS_GRAPHQL_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        query,
        variables: { uid: uid.toLowerCase() },
      }),
    });

    if (!graphqlResponse.ok) {
      // Fallback to onchain query if GraphQL fails
      return await getAttestationOnchain(uid);
    }

    const result = await graphqlResponse.json();

    if (!result.data?.attestation) {
      return NextResponse.json(
        { error: "Attestation not found" },
        { status: 404 }
      );
    }

    const attestation = result.data.attestation;

    // Decode the attestation data
    const schemaEncoder = new SchemaEncoder("string url,string comment,string tags");
    const decodedData = schemaEncoder.decodeData(attestation.data);

    // Format the response
    const formattedData = {
      uid: attestation.id,
      attester: attestation.attester,
      recipient: attestation.recipient,
      schema: attestation.schema.id,
      time: parseInt(attestation.time),
      expirationTime: parseInt(attestation.expirationTime),
      revoked: attestation.revoked,
      data: {
        url: decodedData[0].value.value as string,
        comment: decodedData[1].value.value as string,
        tags: decodedData[2].value.value as string,
      },
    };

    return NextResponse.json(formattedData);
  } catch (error) {
    console.error("Error fetching attestation:", error);

    // Try onchain fallback
    try {
      return await getAttestationOnchain(uid);
    } catch (onchainError) {
      console.error("Onchain fallback failed:", onchainError);
      return NextResponse.json(
        { error: "Failed to fetch attestation" },
        { status: 500 }
      );
    }
  }
}

// Fallback function to get attestation directly from chain
async function getAttestationOnchain(uid: string) {
  try {
    // Use public RPC for Base Sepolia
    const provider = new ethers.JsonRpcProvider(
      "https://sepolia.base.org"
    );

    const eas = new EAS(EAS_CONTRACT_ADDRESS);
    eas.connect(provider);

    const attestation = await eas.getAttestation(uid);

    if (!attestation || attestation.schema === ethers.ZeroHash) {
      return NextResponse.json(
        { error: "Attestation not found" },
        { status: 404 }
      );
    }

    // Decode the attestation data
    const schemaEncoder = new SchemaEncoder("string url,string comment,string tags");
    const decodedData = schemaEncoder.decodeData(attestation.data);

    const formattedData = {
      uid,
      attester: attestation.attester,
      recipient: attestation.recipient,
      schema: attestation.schema,
      time: Number(attestation.time),
      expirationTime: Number(attestation.expirationTime),
      revoked: attestation.revoked,
      data: {
        url: decodedData[0].value.value as string,
        comment: decodedData[1].value.value as string,
        tags: decodedData[2].value.value as string,
      },
    };

    return NextResponse.json(formattedData);
  } catch (error) {
    throw error;
  }
}