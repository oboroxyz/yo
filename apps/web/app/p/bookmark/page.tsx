"use server";
import type { Metadata } from "next";
import { generateMiniAppEmbed } from "@yo-box/libs/utils/farcaster";
import BookmarkDisplay from "./bookmark-display";

type Props = {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
};

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const params = await searchParams;
  const url = params.url as string;
  const comment = params.comment as string;
  const tags = params.tags as string;

  // Generate Mini App embed metadata
  const embedData = generateMiniAppEmbed(url, comment);

  return {
    title: "[yo!] Bookmark",
    description: comment || `Bookmarked: ${url}`,
    openGraph: {
      title: "[yo!] Bookmark",
      description: comment || `Bookmarked: ${url}`,
      images: [embedData.image.url],
    },
    other: {
      "fc:frame": JSON.stringify(embedData),
    },
  };
}

export default async function BookmarkPage({ searchParams }: Props) {
  const params = await searchParams;
  const url = params.url as string;
  const comment = params.comment as string;
  const tags = params.tags as string;

  return <BookmarkDisplay url={url} comment={comment} tags={tags} />;
}