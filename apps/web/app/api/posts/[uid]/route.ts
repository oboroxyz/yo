import { NextRequest, NextResponse } from "next/server";

type Props = {
  params: Promise<{ uid: string }>;
};

export async function GET(request: NextRequest, { params }: Props) {
  const { uid } = await params;

  try {
    // In production, this would fetch from Neynar or another Farcaster API
    // For now, we'll return mock data or integrate with a Farcaster indexer

    // Example Neynar API call (requires API key):
    /*
    const response = await fetch(
      `https://api.neynar.com/v2/farcaster/casts?fid=${uid}&limit=50`,
      {
        headers: {
          'api_key': process.env.NEYNAR_API_KEY!,
        },
      }
    );

    if (!response.ok) {
      throw new Error('Failed to fetch casts');
    }

    const data = await response.json();

    // Filter for bookmark posts (containing [yo!] tag)
    const bookmarkPosts = data.casts.filter((cast: any) =>
      cast.text.includes('[yo!]')
    );
    */

    // Mock data for development
    const mockPosts = [
      {
        hash: "0x" + Math.random().toString(16).slice(2),
        author: {
          fid: uid,
          username: uid,
          displayName: uid,
          pfpUrl: null,
        },
        text: "[yo!] Bookmarked https://github.com/vercel/next.js",
        timestamp: new Date(Date.now() - 1000 * 60 * 60 * 2).toISOString(), // 2 hours ago
        embeds: [
          {
            url: "https://github.com/vercel/next.js",
            metadata: {
              title: "Next.js by Vercel",
              description: "The React Framework for Production",
              image: "https://github.githubassets.com/images/modules/logos_page/GitHub-Mark.png",
            },
          },
        ],
        reactions: {
          likes: 12,
          recasts: 3,
          replies: 2,
        },
        isBookmark: true,
      },
      {
        hash: "0x" + Math.random().toString(16).slice(2),
        author: {
          fid: uid,
          username: uid,
          displayName: uid,
          pfpUrl: null,
        },
        text: "[yo!] Bookmarked https://vitalik.eth.limo/general/2024/05/09/multidim.html\n\nGreat article on multidimensional gas pricing in Ethereum",
        timestamp: new Date(Date.now() - 1000 * 60 * 60 * 24).toISOString(), // 1 day ago
        embeds: [
          {
            url: "https://vitalik.eth.limo/general/2024/05/09/multidim.html",
            metadata: {
              title: "Multidimensional gas pricing",
              description: "Vitalik Buterin's blog post",
            },
          },
        ],
        reactions: {
          likes: 45,
          recasts: 15,
          replies: 8,
        },
        isBookmark: true,
      },
      {
        hash: "0x" + Math.random().toString(16).slice(2),
        author: {
          fid: uid,
          username: uid,
          displayName: uid,
          pfpUrl: null,
        },
        text: "Regular Farcaster post (not a bookmark)",
        timestamp: new Date(Date.now() - 1000 * 60 * 60 * 48).toISOString(), // 2 days ago
        embeds: [],
        reactions: {
          likes: 5,
          recasts: 1,
          replies: 0,
        },
        isBookmark: false,
      },
    ];

    return NextResponse.json({
      posts: mockPosts,
      nextCursor: null,
    });
  } catch (error) {
    console.error("Error fetching posts:", error);
    return NextResponse.json(
      { error: "Failed to fetch posts" },
      { status: 500 }
    );
  }
}