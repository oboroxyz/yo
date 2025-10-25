const ROOT_URL = process.env.NEXT_PUBLIC_URL || process.env.VERCEL_URL;

/**
 * MiniApp configuration object. Must follow the Farcaster MiniApp specification.
 *
 * @see {@link https://miniapps.farcaster.xyz/docs/guides/publishing}
 */
export const minikitConfig = {
  accountAssociation: {
    header: "eyJmaWQiOjIwNzMxLCJ0eXBlIjoiY3VzdG9keSIsImtleSI6IjB4ZjYwZUY0NDQ4MmYyNDNFMjZEYTQ1MzcyZUY0M0JiNjFDNTI0ODMyRSJ9",
    payload: "eyJkb21haW4iOiJ5by5ib3gifQ",
    signature: "6aBbT14fjcBdHnuS/Fr2nxpJ6k+z9xQz/ymRgALwMFtVsv5F9zt0nI1dyeNfNvR95uw2wgtsT3EXMc7Su7+oqxw="
  },
  baseBuilder: {
    allowedAddresses: [
      "0x1C4e3C31623F12d8f0C17b75e53C186B991FF33B","0x79644701D0e1Ba5b196dE910D34C2Eec2bF2872a"
    ],
  },
  miniapp: {
    version: "1",
    name: "yo!",
    subtitle: "Your onchain buddy",
    description: "Your onchain buddy",
    screenshotUrls: [],
    iconUrl: `${ROOT_URL}/icon.png`,
    splashImageUrl: `${ROOT_URL}/splash.png`,
    splashBackgroundColor: "#F4FF75",
    homeUrl: ROOT_URL,
    webhookUrl: `${ROOT_URL}/api/webhook`,
    primaryCategory: "utility",
    tags: ["bookmarking", "clips", "eas", "attestations"],
    heroImageUrl: `${ROOT_URL}/hero.png`,
    tagline: "",
    ogTitle: "yo!",
    ogDescription: "Your onchain buddy",
    ogImageUrl: `${ROOT_URL}/hero.png`,
  }
} as const;
