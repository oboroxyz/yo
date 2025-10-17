"use server";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import PostsPage from "./posts";

type Props = {
  params: Promise<{ uid: string }>;
};

export const generateMetadata = async ({ params }: Props): Promise<Metadata> => {
  const { uid } = await params;
  // UID is now an EAS attestation UID (hex string starting with 0x)
  const displayId = uid?.startsWith("0x") ? `${uid.slice(0, 6)}...${uid.slice(-4)}` : uid;
  return {
    title: `Bookmark ${displayId} on yo!`,
    description: `View bookmark attestation ${uid} on yo!`,
  };
};

export default async function UserPosts({ params }: Props) {
  const { uid } = await params;

  // Check if uid is a valid EAS attestation UID (hex string)
  const isValidEasUid = /^0x[a-fA-F0-9]{64}$/.test(uid);

  if (!isValidEasUid) {
    notFound();
  }

  return (
    <div className="container mx-auto min-w-screen-sm">
      <PostsPage uid={uid} />
    </div>
  );
}