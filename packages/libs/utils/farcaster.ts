/**
 * Farcaster utility functions for posting casts with frame support
 */

type FarcasterPostOptions = {
  text: string;
  embeds?: string[];
  parentHash?: string;
  channelId?: string;
};

type FarcasterFrameOptions = {
  url: string;
  comment?: string;
  tags?: string;
};

/**
 * Create a Mini App embed URL for a clipped link
 * Following Farcaster Mini App specification
 */
export function createMiniAppEmbedUrl(options: FarcasterFrameOptions): string {
  const baseUrl = process.env.NEXT_PUBLIC_URL || "https://yo.box";

  // Create the Mini App URL that will be launched
  const params = new URLSearchParams({
    url: options.url,
    ...(options.comment && { comment: options.comment }),
    ...(options.tags && { tags: options.tags }),
  });

  // Return the posts page URL which will have proper Mini App metadata
  return `${baseUrl}/p/clip?${params.toString()}`;
}

/**
 * Post to Farcaster using Warpcast's composer URL
 * This opens Warpcast with pre-filled content
 */
export function openWarpcastComposer(text: string, embedUrl?: string) {
  const composerUrl = new URL("https://warpcast.com/~/compose");

  composerUrl.searchParams.set("text", text);

  if (embedUrl) {
    composerUrl.searchParams.set("embeds[]", embedUrl);
  }

  // Open in new tab/window
  if (typeof window !== "undefined") {
    window.open(composerUrl.toString(), "_blank");
  }

  return composerUrl.toString();
}

/**
 * Format clip text for Farcaster post with Mini App embed
 */
export function formatClipCast(_url: string, comment?: string, tags?: string): string {
  // URL is passed but intentionally not included in text (shown in embed instead)
  let text = `[yo!] Clipped`;

  if (comment) {
    text += `\n\n"${comment}"`;
  }

  if (tags) {
    const tagList = tags.split(",").map(tag => `#${tag.trim()}`).join(" ");
    text += `\n\n${tagList}`;
  }

  return text;
}

// Legacy export for backward compatibility
export const formatBookmarkCast = formatClipCast

/**
 * Generate Mini App embed metadata for API response
 */
export function generateMiniAppEmbed(url: string, comment?: string, easUid?: string) {
  const baseUrl = process.env.NEXT_PUBLIC_URL || "https://yo.box";

  return {
    version: "1",
    image: {
      url: `${baseUrl}/api/frame?url=${encodeURIComponent(url)}&comment=${encodeURIComponent(comment || "")}`,
      aspectRatio: "3:2",
    },
    buttons: [
      {
        title: "View Attestation",
        action: {
          type: "launch_miniapp",
          url: easUid ? `${baseUrl}/p/${easUid}` : `${baseUrl}`,
          name: "yo! - Clip Attestation",
          splashBackgroundColor: "#667eea",
        },
      },
    ],
  };
}

/**
 * Post to Farcaster using Neynar API (requires API key and signer)
 * This is for server-side posting
 */
export async function postToFarcasterWithNeynar(
  options: FarcasterPostOptions,
  signerUuid: string,
  apiKey: string
): Promise<{ success: boolean; hash?: string; error?: string }> {
  try {
    const response = await fetch("https://api.neynar.com/v2/farcaster/cast", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "api_key": apiKey,
      },
      body: JSON.stringify({
        signer_uuid: signerUuid,
        text: options.text,
        embeds: options.embeds || [],
        parent: options.parentHash,
        channel_id: options.channelId,
      }),
    });

    if (!response.ok) {
      const error = await response.json();
      return {
        success: false,
        error: error.message || "Failed to post to Farcaster",
      };
    }

    const data = await response.json();
    return {
      success: true,
      hash: data.cast.hash,
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Unknown error occurred",
    };
  }
}

/**
 * Store Farcaster signer credentials securely
 * In production, these should be stored encrypted
 */
export function storeFarcasterSigner(fid: number, signerUuid: string) {
  if (typeof window !== "undefined") {
    // Store in extension's local storage
    const signer = {
      fid,
      signerUuid,
      timestamp: Date.now(),
    };
    localStorage.setItem("farcaster_signer", JSON.stringify(signer));
  }
}

/**
 * Retrieve Farcaster signer credentials
 */
export function getFarcasterSigner(): { fid: number; signerUuid: string } | null {
  if (typeof window !== "undefined") {
    const stored = localStorage.getItem("farcaster_signer");
    if (stored) {
      return JSON.parse(stored);
    }
  }
  return null;
}