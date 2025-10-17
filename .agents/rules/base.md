# base.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Repository Overview

This is a monorepo for the "yo!" project - an onchain browser extension and web application. The project uses Bun as the package manager and runtime, with three main applications and a shared library package.

## Project Structure

```
apps/
├── extention/    # Browser extension (WXT + React + Tailwind)
├── web/          # Next.js web app (deployed to Cloudflare)
└── bookmarklet/  # Bookmarklet implementation

packages/
└── libs/         # Shared components, utilities, and hooks
```

## Development Commands

### Global Commands (from root)
```bash
# Install dependencies
bun install

# Run commands in specific workspaces
bun @ext [command]  # Run command in extension workspace
bun @web [command]  # Run command in web workspace
```

### Extension Development (apps/extention)
```bash
# Development
bun run dev          # Start dev server for Chrome
bun run dev:firefox  # Start dev server for Firefox

# Build
bun run build        # Build for Chrome
bun run build:firefox # Build for Firefox

# Package
bun run zip          # Create Chrome extension zip
bun run zip:firefox  # Create Firefox extension zip

# Type checking
bun run compile      # Run TypeScript type checking
```

### Web Application (apps/web)
```bash
# Development
bun run dev          # Start Next.js dev server

# Build & Deploy
bun run build        # Build Next.js app
bun run preview      # Build with OpenNextJS and preview
bun run deploy       # Deploy to Cloudflare
bun run upload       # Upload to Cloudflare

# Type generation
bun run cf-typegen   # Generate Cloudflare types

# Linting
bun run lint         # Run Next.js linter
```

### Code Quality

The project uses **Biome** for formatting and linting (not ESLint/Prettier):
```bash
# Format code using Biome
bunx biome format --write .

# Lint code using Biome
bunx biome lint .

# Check formatting and linting
bunx biome check .
```

## Architecture

### Extension (WXT Framework)
- Built with WXT (Web Extension Toolkit)
- React 19 with TypeScript
- Tailwind CSS v4 with Vite plugin
- Side panel implementation
- Uses Wagmi for web3 functionality
- OnchainKit integration for blockchain features

### Web Application
- Next.js 15 with App Router
- Deployed to Cloudflare using OpenNextJS adapter
- Tailwind CSS v4
- Integrated with Farcaster Mini App SDK
- Wagmi and OnchainKit for web3

### Shared Libraries (@yo-box/libs)
- Shared React components in `components/`
- Utility functions in `utils/`:
  - `eas.ts` - Ethereum Attestation Service utilities
  - `ethers.ts` - Ethers.js utilities
  - `farcaster.ts` - Farcaster integration
  - `format.ts` - Formatting utilities
  - `queries.ts` - Shared query logic
- Custom hooks in `hooks/`

## Key Technologies

- **Runtime**: Bun (package manager and runtime)
- **Monorepo**: Bun workspaces
- **Linting/Formatting**: Biome (not ESLint/Prettier)
- **Web3**: Wagmi, Viem, Ethers.js, OnchainKit
- **UI**: React 19, Tailwind CSS v4
- **Extension Framework**: WXT
- **Web Framework**: Next.js 15
- **Deployment**: Cloudflare (for web app)

## Configuration Files

- `biome.json` - Code formatting and linting rules
- `tsconfig.json` - TypeScript configuration (root and per-app)
- `wxt.config.ts` - Extension configuration
- `next.config.ts` - Next.js configuration
- `open-next.config.ts` - OpenNextJS Cloudflare adapter config

## Important Notes

- The extension requires proper setup of EAS SDK (Ethereum Attestation Service)
- The web app uses Cloudflare-specific features via OpenNextJS
- All packages use workspace protocol for internal dependencies (`workspace:*`)
- No test scripts are currently configured in the project