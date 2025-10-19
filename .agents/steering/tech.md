# Technology Stack

## Architecture

### Monorepo Structure
- **Package Manager**: Bun (v1.2.14+)
- **Workspace Management**: Bun workspaces with `apps/*` and `packages/*`
- **Build System**: Multiple per-app build tools (Next.js, WXT, native Bun)

### High-Level Design
```
┌─────────────────────────────────────────────────────────┐
│                    Client Interfaces                     │
├──────────────┬──────────────┬──────────────┬────────────┤
│   Web App    │  Extension   │ Bookmarklet  │ Farcaster  │
│  (Next.js)   │    (WXT)     │   (Vanilla)  │  (Frame)   │
└──────┬───────┴──────┬───────┴──────┬───────┴─────┬──────┘
       │              │              │             │
       └──────────────┴──────────────┴─────────────┘
                      │
              ┌───────▼────────┐
              │  Shared Libs   │
              │  (@yo-box/libs)│
              └───────┬────────┘
                      │
       ┌──────────────┼──────────────┐
       │              │              │
  ┌────▼────┐  ┌──────▼──────┐  ┌───▼────┐
  │  Viem/  │  │  EAS SDK    │  │Farcaster│
  │  Wagmi  │  │  (Ethers)   │  │  SDK   │
  └────┬────┘  └──────┬──────┘  └───┬────┘
       │              │              │
       └──────────────┴──────────────┘
                      │
              ┌───────▼────────┐
              │  Base Blockchain│
              │   (Mainnet/L2)  │
              └─────────────────┘
```

## Frontend

### Web Application (@yo-box/web)
- **Framework**: Next.js 15.3.4 (App Router)
- **React**: 19.0.0 with Server Components
- **Styling**: Tailwind CSS 4.1.13 with PostCSS
- **UI Components**:
  - Base UI Components (@base-ui-components/react)
  - Phosphor Icons (@phosphor-icons/react)
- **State Management**:
  - TanStack Query (React Query) 5.81.5
  - Jotai (atoms) 2.15.0
- **Deployment**: Cloudflare via OpenNext (@opennextjs/cloudflare)

### Browser Extension (@yo-box/extension)
- **Framework**: WXT 0.20.11 (Web Extension Tools)
- **React**: 19.2.0 with React Router 7.9.3
- **Build**: Vite (via WXT) with TypeScript
- **UI**:
  - Tailwind CSS 4.1.11 with Vite plugin
  - shadcn/ui components (class-variance-authority, tailwind-merge)
- **Forms**: React Hook Form 7.63.0 with Zod 4.1.11 validation
- **Browser Support**: Chrome, Firefox, Edge, Safari (Manifest V3/V2)

### Bookmarklet (@yo-box/bookmarklet)
- **Runtime**: Vanilla JavaScript (compiled from TypeScript)
- **Build**: Bun native bundler
- **Size**: Minified for bookmark bar injection
- **Target**: Universal browser support (mobile + desktop)

## Backend

### Web App Server
- **Runtime**: Next.js 15 Server Actions + API Routes
- **Deployment**: Cloudflare Workers (edge runtime)
- **SSR**: React Server Components with streaming
- **API Routes**:
  - `/api/auth` - Farcaster Quick Auth
  - `/api/attestation/[uid]` - EAS attestation queries
  - `/api/posts/[uid]` - Post data retrieval
  - `/api/frame` - Farcaster frame handler

### Smart Contract Integration
- **No Custom Contracts**: Uses existing EAS contracts on Base
- **EAS Contract Address**: `0x4200000000000000000000000000000000000021` (Base)
- **Schema**: Custom bookmark schema for attestations

## Blockchain & Web3

### Ethereum Integration
- **Primary Library**: Viem 2.31.6+ (modern, lightweight alternative to ethers)
- **React Hooks**: Wagmi 2.16.3+ (React hooks for Ethereum)
- **Fallback**: Ethers 6.15.0 (for EAS SDK compatibility)
- **Chain**: Base (Ethereum L2)
  - Base Mainnet for production
  - Base Sepolia for testing

### Attestation Service
- **SDK**: @ethereum-attestation-service/eas-sdk 2.9.1-beta.1
- **Schema**: Custom schema for bookmarks
  - `string url` - Bookmarked URL
  - `string comment` - User comment/notes
  - `string tags` - Comma-separated tags
- **Features**: Revocable attestations, no expiration

### Web3 UI
- **OnchainKit**: @coinbase/onchainkit (latest) - Coinbase's React components
  - Wallet connection
  - Transaction flows
  - Identity components

### Social Protocol
- **Farcaster SDK**: @farcaster/miniapp-sdk 0.1.8+
- **Authentication**: @farcaster/quick-auth 0.0.7 (dev)
- **Features**:
  - User FID (Farcaster ID) verification
  - Frame/embed generation
  - Mini App context access

## Development Environment

### Required Tools
- **Bun**: 1.2.14 or later (primary runtime)
- **Node.js**: 20+ (for tooling compatibility)
- **TypeScript**: 5.8.3 or 5.9.2 (varies by package)
- **Git**: For version control

### Code Quality
- **Linter**: Biome (@biomejs/biome 2.2.6) - Replaces ESLint + Prettier
- **Type Checking**: TypeScript strict mode enabled
- **Compiler Options**:
  - `strict: true`
  - `noUncheckedIndexedAccess: true`
  - `noImplicitOverride: true`
  - Module: `Preserve` (modern ESM)
  - Module Resolution: `bundler`

### Build Tools by App
| App | Build Tool | Dev Server | Output |
|-----|-----------|------------|--------|
| web | Next.js | `next dev` | Cloudflare Workers |
| extension | WXT + Vite | `wxt` | Browser extension bundle |
| bookmarklet | Bun bundler | N/A | Minified JS snippet |
| libs | N/A | N/A | TypeScript source (consumed by apps) |

## Common Commands

### Monorepo Root
```bash
# Install all dependencies
bun install

# Run web app commands
bun @web <command>

# Run extension commands
bun @ext <command>
```

### Web App (@yo-box/web)
```bash
# Development server (localhost:3000)
bun dev

# Production build
bun build

# Cloudflare preview
bun preview

# Cloudflare deploy
bun deploy

# Generate Cloudflare types
bun cf-typegen

# Lint
bun lint
```

### Browser Extension (@yo-box/extension)
```bash
# Development (Chrome)
bun dev

# Development (Firefox)
bun dev:firefox

# Build production
bun build

# Build for Firefox
bun build:firefox

# Create distribution zip
bun zip

# Type checking
bun compile

# Post-install WXT setup
bun postinstall
```

### Bookmarklet (@yo-box/bookmarklet)
```bash
# Build minified bookmarklet
bun build

# Generate bookmarklet code
bun run generate
```

## Environment Variables

### Web App
```bash
# Cloudflare deployment
CLOUDFLARE_ACCOUNT_ID=<account-id>
CLOUDFLARE_API_TOKEN=<api-token>

# Blockchain
NEXT_PUBLIC_CHAIN=base # or base-sepolia
NEXT_PUBLIC_WALLET_CONNECT_PROJECT_ID=<project-id>

# Farcaster
NEXT_PUBLIC_FARCASTER_CLIENT_ID=<client-id>
FARCASTER_API_SECRET=<api-secret>

# App URLs
NEXT_PUBLIC_APP_URL=https://yo.box
```

### Extension
```bash
# Blockchain
VITE_CHAIN=base
VITE_WALLET_CONNECT_PROJECT_ID=<project-id>

# Farcaster
VITE_FARCASTER_CLIENT_ID=<client-id>
```

### Development
```bash
# Local development
NODE_ENV=development

# Feature flags
NEXT_PUBLIC_ENABLE_REVIEWS=false
NEXT_PUBLIC_ENABLE_REPUTATIONS=false
```

## Port Configuration

### Standard Ports
| Service | Port | URL |
|---------|------|-----|
| Web App (dev) | 3000 | http://localhost:3000 |
| Extension (dev) | N/A | chrome://extensions |
| Cloudflare Preview | 8788 | http://localhost:8788 |

### Browser Extension Loading
- Chrome: `chrome://extensions` → Load unpacked → `.output/chrome-mv3`
- Firefox: `about:debugging#/runtime/this-firefox` → Load Temporary Add-on
- Edge: `edge://extensions` → Load unpacked → `.output/chrome-mv3`

## Key Dependencies Version Matrix

| Package | Web | Extension | Libs | Purpose |
|---------|-----|-----------|------|---------|
| react | 19.0.0 | 19.2.0 | 19.2.0 | UI framework |
| typescript | ^5 | 5.8.3 | ^5 | Type safety |
| viem | 2.31.6 | 2.38.1 | 2.37.11 | Ethereum client |
| wagmi | 2.16.3 | 2.18.0 | 2.17.5 | React + Ethereum |
| tailwindcss | 4.1.13 | 4.1.11 | N/A | Styling |
| @farcaster/miniapp-sdk | 0.1.8 | 0.1.10 | N/A | Farcaster |
| @coinbase/onchainkit | latest | 1.1.1 | N/A | Web3 UI |

## Testing

**Status**: Not yet configured
**Planned**: Vitest + Testing Library + Playwright

## Deployment

### Web Application
- **Platform**: Cloudflare Pages + Workers
- **Tool**: OpenNext for Next.js → Cloudflare adapter
- **Commands**:
  - `bun preview` - Local Cloudflare emulation
  - `bun deploy` - Deploy to Cloudflare
  - `bun upload` - Upload build artifacts

### Browser Extension
- **Chrome Web Store**: Manual upload of zip from `bun zip`
- **Firefox Add-ons**: Manual upload of zip from `bun zip:firefox`
- **Self-hosted**: Distribute `.output/` directory or zip files

### Bookmarklet
- **Distribution**: Hosted on web app as drag-to-bookmark link
- **URL Format**: `javascript:(function(){...})();`
- **Build Output**: Minified code in `dist/bookmarklet.min.js`
