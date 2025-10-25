# Project Structure

## Root Directory Organization

```
yo/                           # Monorepo root
├── apps/                     # Application packages (web, extension, bookmarklet)
│   ├── web/                  # Next.js web application
│   ├── extension/            # Browser extension (WXT)
│   └── bookmarklet/          # Bookmarklet script
├── packages/                 # Shared library packages
│   └── libs/                 # Common utilities and components
├── .kiro/                    # Kiro spec-driven development
│   ├── specs/                # Feature specifications
│   └── steering/             # Project steering documents (this file)
├── .claude/                  # Claude Code configuration
│   ├── commands/             # Custom slash commands
│   └── settings.local.json   # Local settings
├── .agents/                  # Agent rules and configurations
│   └── rules/
├── package.json              # Root workspace configuration
├── tsconfig.json             # Root TypeScript config
├── biome.json                # Biome linter/formatter config
├── README.md                 # Project documentation
├── CLAUDE.md                 # Claude Code project instructions
└── AGENTS.md                 # Agent workflow documentation
```

### Key Characteristics
- **Monorepo**: Single repository with multiple packages
- **Workspaces**: `apps/*` and `packages/*` managed by Bun workspaces
- **Shared Code**: Common libraries in `packages/libs` consumed by all apps
- **Independent Builds**: Each app has its own build configuration and output

## Apps Directory (`apps/`)

### Web Application (`apps/web/`)

Next.js 15 application with App Router, deployed to Cloudflare.

```
apps/web/
├── app/                      # Next.js App Router
│   ├── api/                  # API routes
│   │   ├── auth/             # Farcaster authentication
│   │   ├── attestation/      # EAS attestation queries
│   │   ├── posts/            # Post data retrieval
│   │   └── frame/            # Farcaster frame handler
│   ├── [uid]/                # User profile pages (dynamic route)
│   ├── e/[...url]/           # URL shortener/redirect (catch-all)
│   ├── p/                    # Post/content pages
│   │   ├── bookmark/         # Bookmark display and form
│   │   └── [uid]/            # Individual post view
│   ├── .well-known/          # Protocol metadata
│   │   └── farcaster.json/   # Farcaster manifest
│   ├── layout.tsx            # Root layout
│   ├── page.tsx              # Home page
│   ├── not-found.tsx         # 404 page
│   └── rootProvider.tsx      # Client-side providers (wagmi, query, etc.)
├── public/                   # Static assets
├── .next/                    # Next.js build output (gitignored)
├── .open-next/               # OpenNext build artifacts (gitignored)
├── next.config.ts            # Next.js configuration
├── open-next.config.ts       # Cloudflare adapter config
├── minikit.config.ts         # Farcaster Minikit config
├── postcss.config.mjs        # PostCSS configuration
├── biome.json                # Biome config (linter/formatter)
├── tsconfig.json             # TypeScript configuration
├── package.json              # Dependencies and scripts
└── README.md                 # Web app documentation
```

**Route Structure**:
- `/` - Landing page
- `/[uid]` - User profile by UID
- `/p/bookmark` - Bookmark creation/display
- `/p/[uid]` - Individual post by UID
- `/e/[...url]` - URL shortener/redirect
- `/api/auth` - Farcaster Quick Auth endpoint
- `/api/attestation/[uid]` - Query EAS attestations
- `/api/frame` - Farcaster frame interactions

### Browser Extension (`apps/extension/`)

WXT-based browser extension with sidepanel support.

```
apps/extension/
├── entrypoints/              # Extension entry points
│   ├── background.ts         # Service worker / background script
│   ├── content/              # Content script (injected into pages)
│   │   ├── index.tsx         # Content script entry
│   │   └── App.tsx           # Content UI component
│   └── sidepanel/            # Sidepanel interface
│       ├── main.tsx          # React entry point
│       └── App.tsx           # Main sidepanel app
├── components/               # React components
│   ├── pages/                # Page components
│   │   ├── Home.tsx          # Home/dashboard
│   │   ├── Add.tsx           # Add bookmark
│   │   ├── List.tsx          # Browse bookmarks
│   │   ├── MyList.tsx        # User's bookmarks
│   │   └── Setting.tsx       # Settings page
│   ├── BookmarkForm.tsx      # Bookmark submission form
│   ├── BookmarkLists.tsx     # Bookmark list display
│   ├── Layout.tsx            # Common layout wrapper
│   ├── TabInfo.tsx           # Current tab information
│   └── UserInfo.tsx          # User profile display
├── hooks/                    # Custom React hooks
│   ├── use-mobile.ts         # Mobile detection
│   ├── use-settings.ts       # Settings persistence
│   ├── use-theme.ts          # Theme management (dark/light)
│   ├── useBookmarks.ts       # Bookmark data fetching
│   └── useEthersSigner.ts    # Wagmi to Ethers signer adapter
├── lib/                      # Utility libraries
│   ├── utils.ts              # Common utilities (cn, etc.)
│   └── wagmi.ts              # Wagmi configuration
├── public/                   # Extension assets (icons, manifest)
├── .wxt/                     # WXT build artifacts (gitignored)
├── .output/                  # Extension build output (gitignored)
├── wxt.config.ts             # WXT framework configuration
├── biome.json                # Biome config
├── tsconfig.json             # TypeScript configuration
├── package.json              # Dependencies and scripts
└── README.md                 # Extension documentation
```

**Extension Structure**:
- **Background**: Service worker for extension lifecycle, manages sidepanel
- **Content Script**: Injected into web pages for data capture
- **Sidepanel**: Main UI interface (primary interaction point)
- **Pages**: React Router for multi-page navigation within sidepanel

### Bookmarklet (`apps/bookmarklet/`)

Minimal vanilla JavaScript bookmarklet for quick bookmark capture.

```
apps/bookmarklet/
├── src/
│   └── main.ts               # Bookmarklet source code
├── dist/                     # Built bookmarklet (gitignored)
│   ├── bookmarklet.min.js    # Minified production code
│   ├── bookmarklet.dev.js    # Development version
│   └── bookmarklet.meta.json # Build metadata
├── package.json              # Package configuration
├── tsconfig.json             # TypeScript configuration
└── README.md                 # Bookmarklet documentation
```

**Build Process**:
- TypeScript source compiled to vanilla JavaScript
- Minified for browser bookmark bar
- Generates both dev and production versions

## Packages Directory (`packages/`)

### Shared Libraries (`packages/libs/`)

Common utilities, components, and hooks shared across all apps.

```
packages/libs/
├── components/               # Shared React components
│   ├── ui/                   # UI primitives
│   │   └── Toast.tsx         # Toast notifications
│   ├── svg/                  # SVG icon components
│   │   ├── FC.tsx            # Farcaster logo
│   │   └── Logo.tsx          # yo! logo
│   └── DarkModeButton.tsx    # Dark mode toggle component
├── hooks/                    # Shared React hooks
│   └── useDarkMode.ts        # Dark mode state management
├── utils/                    # Utility functions
│   ├── bookmarklet.ts        # Bookmarklet code generation
│   ├── eas.ts                # EAS attestation helpers
│   ├── ethers.ts             # Ethers.js utilities
│   ├── farcaster.ts          # Farcaster frame/embed generation
│   ├── format.ts             # Formatting utilities
│   └── queries.ts            # Data fetching utilities
├── index.ts                  # Package entry point (exports)
├── package.json              # Dependencies
├── tsconfig.json             # TypeScript configuration
└── README.md                 # Library documentation
```

**Export Structure** (`index.ts`):
- Components exported from `components/`
- Hooks exported from `hooks/`
- Utils exported from `utils/`
- Used via `@yo-box/libs` import alias in consuming apps

## Code Organization Patterns

### Import Structure

#### Workspace Dependencies
```typescript
// From web app or extension to shared libs
import { DarkModeButton } from '@yo-box/extension/components/DarkModeButton'
import { useDarkMode } from '@yo-box/extension/hooks/useDarkMode'
import { attestBookmark } from '@yo-box/libs/utils/eas'
```

#### External Dependencies
```typescript
// Blockchain
import { useAccount, useConnect } from 'wagmi'
import { createPublicClient } from 'viem'

// UI
import { BookmarksIcon } from '@phosphor-icons/react'
import { OnchainKitProvider } from '@coinbase/onchainkit'

// State
import { useQuery } from '@tanstack/react-query'
import { atom, useAtom } from 'jotai'
```

#### Next.js App Router Patterns
```typescript
// Server Components (default in app/)
import { headers } from 'next/headers'
export default async function Page() { ... }

// Client Components (marked with directive)
'use client'
import { useState } from 'react'
export default function ClientComponent() { ... }

// Server Actions
'use server'
export async function submitBookmark(data: FormData) { ... }
```

### File Naming Conventions

| Type              | Convention           | Example                |
| ----------------- | -------------------- | ---------------------- |
| React Components  | PascalCase.tsx       | `BookmarkForm.tsx`     |
| Utility Functions | camelCase.ts         | `formatDate.ts`        |
| Hooks             | useCamelCase.ts      | `useDarkMode.ts`       |
| Types/Interfaces  | PascalCase.ts        | `BookmarkData.ts`      |
| API Routes        | kebab-case/route.ts  | `api/auth/route.ts`    |
| Config Files      | kebab-case.config.ts | `wxt.config.ts`        |
| Constants         | UPPER_SNAKE_CASE     | `EAS_CONTRACT_ADDRESS` |

### Directory Naming
- **Components**: `components/` (lowercase, plural)
- **Utilities**: `utils/` or `lib/` (lowercase, plural)
- **Hooks**: `hooks/` (lowercase, plural)
- **Types**: `types/` or co-located with usage
- **Assets**: `assets/` or `public/` (lowercase)

### Component Organization

#### Shared Components (`packages/libs/components/`)
```typescript
// ui/ - Base UI primitives (headless, styled)
ui/Toast.tsx          // Toast notification system
ui/Button.tsx         // (future) Button component
ui/Modal.tsx          // (future) Modal dialog

// svg/ - SVG icon components
svg/Logo.tsx          // App logo
svg/FC.tsx            // Farcaster logo

// Root level - Composite/feature components
DarkModeButton.tsx    // Dark mode toggle with state
```

#### App-Specific Components
```typescript
// Extension: pages/ subdirectory for route components
components/pages/Home.tsx
components/pages/Add.tsx

// Extension: Top-level for shared components
components/BookmarkForm.tsx
components/Layout.tsx

// Web: Co-located with routes in app/ directory
app/p/bookmark/bookmark-display.tsx
```

### Utility Organization

```typescript
// packages/libs/utils/
eas.ts          // EAS attestation functions (attestBookmark, etc.)
ethers.ts       // Ethers.js helpers (signer conversion, etc.)
farcaster.ts    // Farcaster utilities (frame generation, etc.)
bookmarklet.ts  // Bookmarklet code generation
format.ts       // Data formatting (dates, addresses, etc.)
queries.ts      // Data fetching/query helpers
```

**Principle**: Group by domain/feature, not by function type (e.g., `eas.ts` not `attestations.ts` + `schemas.ts`)

## TypeScript Configuration

### Root Configuration (`tsconfig.json`)
```json
{
  "compilerOptions": {
    "lib": ["ESNext"],
    "target": "ESNext",
    "module": "Preserve",          // Modern ESM
    "moduleResolution": "bundler", // For Bun/Vite
    "jsx": "react-jsx",            // Modern JSX transform
    "strict": true,                // Full type safety
    "noUncheckedIndexedAccess": true,
    "noImplicitOverride": true,
    "allowImportingTsExtensions": true,
    "verbatimModuleSyntax": true,
    "noEmit": true
  }
}
```

### Package-Specific Configs
- **Web**: Extends root, adds Next.js plugin
- **Extension**: Extends root, adds WXT types
- **Libs**: Extends root, library-specific settings
- **Bookmarklet**: Extends root, minimal config

## Build Outputs

### Gitignored Build Directories
```
.next/                # Next.js build cache
.output/              # WXT extension build
.open-next/           # OpenNext Cloudflare adapter
.wxt/                 # WXT framework generated files
dist/                 # Generic build outputs
node_modules/         # Dependencies
```

### Published Outputs
- **Web**: Cloudflare Workers deployment
- **Extension**: Browser extension packages (`.zip` from `bun zip`)
- **Bookmarklet**: Minified JavaScript snippet (embedded in web app)

## Key Architectural Principles

### 1. Workspace Isolation
- Each app has independent dependencies (peer deps shared via root)
- Apps can run/build independently
- Shared code only through `packages/libs`

### 2. TypeScript-First
- All source code in TypeScript
- Strict mode enabled across all packages
- No `any` types without explicit justification

### 3. Shared Library Pattern
- Common code in `packages/libs`
- Consumed via workspace protocol (`workspace:*`)
- Re-exported from `index.ts` for clean imports

### 4. Configuration Inheritance
- TypeScript configs extend from root
- Biome config at root, can override per-app
- Package.json scripts follow consistent naming

### 5. Monorepo Scripts
- Root scripts delegate to apps via `bun --filter`
- Shortcuts: `bun @web dev` → `cd apps/web && bun dev`
- Per-app scripts in respective `package.json`

### 6. Modern JavaScript
- ESM modules everywhere
- No CommonJS (except legacy deps)
- Module: "Preserve" for modern bundlers
- Top-level await supported

### 7. Component Composition
- Small, single-purpose components
- Shared components in `packages/libs`
- App-specific components in respective `components/`
- Co-location with routes for page components (Next.js)

### 8. State Management Strategy
- **Local State**: React `useState` for component-specific
- **Global Client State**: Jotai atoms for cross-component state
- **Server State**: TanStack Query for data fetching/caching
- **Blockchain State**: Wagmi hooks for wallet/chain data
- **Persistent State**: localStorage via WXT Storage API (extension)

### 9. Styling Architecture
- **Framework**: Tailwind CSS 4.x across all apps
- **Configuration**: Per-app Tailwind configs (web, extension)
- **Components**: Utility classes, no CSS modules
- **Theming**: CSS variables + `dark:` class for dark mode
- **Icons**: Phosphor Icons library, SVG components for logos

### 10. Error Handling
- **API Routes**: Try/catch with proper HTTP status codes
- **Client Components**: Error boundaries (React)
- **Async Operations**: Promise rejection handling
- **Blockchain Ops**: Graceful wallet connection failures

## Special Directories

### `.kiro/` - Spec-Driven Development
- `specs/` - Feature specification documents
- `steering/` - Project-wide steering documents (product, tech, structure)

### `.claude/` - Claude Code Configuration
- `commands/` - Custom slash commands for Claude Code
- `settings.local.json` - User-specific Claude settings

### `.agents/` - Agent Rules
- `rules/base.md` - Base agent behavior rules

### Version Control
```gitignore
# Build outputs
.next/
.output/
.open-next/
.wxt/
dist/

# Dependencies
node_modules/

# Environment
.env
.env.local

# Editor
.vscode/
.idea/

# OS
.DS_Store
```

## Import Path Aliases

### Next.js Web App
```typescript
// Configured in tsconfig.json
"@/*": ["./app/*"]          // App directory imports
"@yo-box/libs": ["../../packages/libs"]
```

### Browser Extension
```typescript
// Configured in tsconfig.json
"@/*": ["./*"]              // Root imports
"@yo-box/libs": ["../../packages/libs"]
```

### Shared Libs
```typescript
// No aliases needed - all exports via index.ts
export * from './components/DarkModeButton'
export * from './hooks/useDarkMode'
export * from './utils/eas'
```

## Development Workflow

### Adding a New Feature
1. **Update steering** (if architectural impact): Edit `.kiro/steering/*.md`
2. **Create spec** (for complex features): Use `/kiro:spec-init`
3. **Implement in libs** (if shared): Add to `packages/libs`
4. **Implement in app(s)**: Build feature in specific app(s)
5. **Test across apps**: Verify shared code works everywhere

### Adding a New Dependency
```bash
# Add to specific app
cd apps/web
bun add <package>

# Add to shared libs
cd packages/libs
bun add <package>

# Add workspace-wide dev dependency
bun add -d <package>  # at root
```

### Creating a New Shared Component
```bash
# 1. Create in libs
packages/libs/components/NewComponent.tsx

# 2. Export from index
packages/libs/index.ts: export * from './components/NewComponent'

# 3. Use in apps
import { NewComponent } from '@yo-box/extension/components/NewComponent'
```

## Future Structure Considerations

### Potential Additions
- `packages/types/` - Shared TypeScript types
- `packages/config/` - Shared configurations (Biome, TS, etc.)
- `apps/mobile/` - React Native mobile app
- `packages/contracts/` - Smart contract code (if custom contracts added)
- `e2e/` - End-to-end tests (Playwright)
- `docs/` - Generated documentation

### Testing Structure (Planned)
```
packages/libs/
├── __tests__/           # Unit tests
├── components/
│   └── __tests__/       # Component tests
└── utils/
    └── __tests__/       # Utility tests

apps/web/
├── __tests__/           # Integration tests
└── e2e/                 # E2E tests (Playwright)
```
