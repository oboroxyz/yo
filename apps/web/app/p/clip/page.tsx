"use server";
import type { Metadata } from "next";
import { generateMiniAppEmbed } from "@yo-box/libs/utils/farcaster";
import ClipDisplay from "./clip-display";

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
    title: "[yo!] Clip",
    description: comment || `Clipped: ${url}`,
    openGraph: {
      title: "[yo!] Clip",
      description: comment || `Clipped: ${url}`,
      images: [embedData.image.url],
    },
    other: {
      "fc:frame": JSON.stringify(embedData),
    },
  };
}

export default async function ClipPage({ searchParams }: Props) {
  const params = await searchParams;
  const url = params.url as string;
  const comment = params.comment as string;
  const tags = params.tags as string;

  return <ClipDisplay url={url} comment={comment} tags={tags} />;
}
