# Product Overview

## Description

**yo!** is a decentralized social platform that serves as "your onchain buddy" - helping users manage and share web3-native bookmarks, reviews, and reputations. The platform bridges traditional web browsing with blockchain-based social features by allowing users to capture, attest, and share content across multiple interfaces (web app, browser extension, and bookmarklet).

## Core Features

### Bookmarks
- **On-chain Attestations**: Bookmarks are stored as Ethereum Attestation Service (EAS) attestations on Base blockchain
- **Multi-platform Capture**: Users can save bookmarks via:
  - Web application interface
  - Browser extension (sidepanel)
  - Bookmarklet (drag-to-bookmark bar)
- **Rich Metadata**: Each bookmark includes URL, title, optional comments, tags, and page metadata (description, OG images)
- **Farcaster Integration**: Bookmarks can be shared as Farcaster frames/embeds

### Reviews
- User-generated reviews with on-chain attestations
- Planned feature (coming soon)

### Reputations
- Reputation system built on attestations
- Planned feature (coming soon)

### Farcaster Mini App
- Native integration with Farcaster social network
- Quick authentication using Farcaster identities (FID)
- Share bookmarks and content within Farcaster ecosystem
- Frame-based interactions

### Browser Extension
- Modern sidepanel interface for Chrome, Firefox, Edge, and Safari
- Quick bookmark capture from any webpage
- Integrated wallet connection for on-chain operations
- Theme support (dark/light/system)

### Bookmarklet
- One-click bookmark capture for mobile and desktop browsers
- Intelligent page data extraction (selected text, meta descriptions, images)
- Popup interface for quick bookmark submission

## Target Use Case

### Primary Scenarios

1. **Web3 Content Curation**: Users who want to bookmark and share web3-related content (DeFi protocols, NFT collections, DAOs, etc.) with verifiable on-chain provenance

2. **Decentralized Social Bookmarking**: Building a social graph of bookmarks where users can discover content through their network's attestations

3. **Reputation Building**: Creating verifiable track records of content discovery, reviews, and recommendations through blockchain attestations

4. **Cross-platform Workflow**: Seamlessly capturing content from any browser (via extension or bookmarklet) and accessing it through web or Farcaster

### Target Users

- **Web3 Enthusiasts**: Active participants in blockchain ecosystems who want to organize and share their discoveries
- **Farcaster Users**: Social network users who want enhanced content curation tools
- **Content Curators**: Individuals building reputation through consistent, quality recommendations
- **Researchers**: People tracking and organizing web3 resources with verifiable timestamps

## Key Value Proposition

### Unique Benefits

1. **Verifiable Provenance**: Every bookmark is an on-chain attestation, providing:
   - Immutable timestamp of discovery
   - Cryptographic proof of authorship
   - Transparent history of recommendations

2. **Social Layer on Web3**: Unlike traditional bookmarking tools, yo! integrates directly with:
   - Farcaster social graph
   - Ethereum wallet identities
   - On-chain reputation systems

3. **Multi-Interface Flexibility**: Same data accessible through:
   - Full-featured web application
   - Convenient browser extension
   - Lightweight bookmarklet
   - Farcaster Mini App

4. **Privacy with Transparency**: Users control their wallet/identity while their public attestations build verifiable reputation

5. **Composability**: Attestations follow EAS standard schema, enabling:
   - Integration with other EAS-compatible apps
   - Programmable interactions with attestation data
   - Future extension with additional attestation types (reviews, ratings, etc.)

### Differentiators

- **Blockchain-Native**: Not a traditional app with "blockchain bolted on" - attestations are first-class citizens
- **Farcaster-First**: Deep integration with emerging social protocol, not just another web3 Twitter clone
- **Developer-Friendly**: Built on standards (EAS, Farcaster) with clear schemas and APIs
- **Monorepo Architecture**: All platforms share core libraries, ensuring consistency across interfaces

## Current Status

**Phase**: Early development / MVP
- ✅ Web application with Next.js + Cloudflare deployment
- ✅ Browser extension framework (WXT)
- ✅ Bookmarklet implementation
- ✅ EAS attestation integration
- ✅ Farcaster frame/embed support
- 🚧 Reviews and Reputations (planned)
- 🚧 Full extension feature implementation

**Building**: [@yujiym](https://farcaster.xyz/yujiym) on Farcaster
