<!--
Sync Impact Report
==================
Version Change: INITIAL → 1.0.0
Type: MINOR (new constitution creation from steering files)
Date: 2025-10-20

Modified Principles:
- Migrated from .agents/steering/ (product.md, tech.md, structure.md)

Added Sections:
- Core Principles (5 principles: Monorepo, TypeScript, Blockchain, Shared Libraries, Modern ESM)
- Technology Stack
- Development Workflow
- Governance

Removed Sections: None (initial version)

Templates Status:
- ✅ plan-template.md: Constitution Check section compatible
- ✅ spec-template.md: Technology-agnostic requirement validated
- ✅ tasks-template.md: Aligned with project structure patterns
- ✅ Commands: Generic agent references preserved

Follow-up TODOs: None
-->

# yo! Constitution

## Core Principles

### I. Monorepo Workspace Isolation

Each application (web, extension, bookmarklet) MUST be independently buildable and runnable.
Apps SHALL have independent dependencies with shared peer dependencies managed at workspace root.
Common code MUST be shared exclusively through `packages/libs` using workspace protocol
(`workspace:*`). Direct app-to-app dependencies are prohibited.

**Rationale**: Enables parallel development, reduces coupling, allows independent deployment
cycles, prevents circular dependencies, and maintains clear boundaries between applications.

### II. TypeScript-First with Strict Type Safety (NON-NEGOTIABLE)

All source code MUST be written in TypeScript with strict mode enabled. The following compiler
options are mandatory and NON-NEGOTIABLE:

- `strict: true` - Full type safety enforcement
- `noUncheckedIndexedAccess: true` - Array/object access safety
- `noImplicitOverride: true` - Explicit override declarations

Use of `any` types requires explicit justification documented in code comments. Type
definitions MUST be comprehensive and accurate for all public APIs.

**Rationale**: Type safety prevents runtime errors, improves code maintainability, enables
superior IDE support, serves as living documentation, and catches bugs at compile time.

### III. Blockchain-Native Architecture

Features MUST be designed with blockchain attestations as first-class primitives, not
afterthoughts. All user-generated content (bookmarks, reviews, reputations) SHALL be stored
as Ethereum Attestation Service (EAS) attestations on Base blockchain. UI components and
backend systems are views and indexes into on-chain data, never the source of truth.

**Rationale**: Ensures decentralization, provides verifiable provenance and immutable history,
enables composability with other web3 applications, prevents platform lock-in, and aligns with
the core value proposition of on-chain social features.

### IV. Shared Library Pattern

Common code (components, hooks, utilities) MUST be placed in `packages/libs` and consumed via
workspace dependencies. Shared code MUST be:

- Self-contained with minimal external dependencies
- Independently testable without app context
- Exported through `packages/libs/index.ts` for clean imports
- Documented with TypeScript types and JSDoc for complex functions
- Free of app-specific configuration or business logic

Code duplication across apps signals a need to extract to shared libraries.

**Rationale**: Prevents code duplication, ensures UI/UX consistency across platforms (web,
extension, bookmarklet), maintains clear separation of concerns, and creates reusable
components that work universally.

### V. Modern ESM-Only Module System

All code MUST use ECMAScript Modules (ESM). CommonJS is prohibited except in legacy
dependencies. TypeScript module configuration MUST use:

- `"module": "Preserve"` - Preserves modern module syntax
- `"moduleResolution": "bundler"` - Optimized for Bun/Vite/modern tools

Top-level await is supported and encouraged. Dynamic imports MUST use ESM `import()` syntax.

**Rationale**: Future-proof code, enables better tree-shaking and smaller bundles, provides
clearer dependency graphs, aligns with JavaScript language evolution, and is optimized for
modern bundlers (Bun, Vite).

## Technology Stack

### Mandatory Technologies

- **Runtime**: Bun 1.3.0+ (package management, monorepo scripts, build tasks)
- **Language**: TypeScript 5.8+ with strict mode
- **Frameworks**:
  - Web: Next.js 15+ (App Router, React Server Components)
  - Extension: WXT 0.20+ (browser extension framework)
  - Bookmarklet: Vanilla JavaScript (compiled from TypeScript)
- **Blockchain**:
  - Viem 2.31+ and Wagmi 2.16+ for all blockchain interactions (PRIMARY)
  - Ethers 6.15+ ONLY for EAS SDK compatibility (minimize usage)
  - Chain: Base (Ethereum L2) - mainnet for production, Sepolia for testing
- **Attestations**: @ethereum-attestation-service/eas-sdk (standard schema)
- **Social**: @farcaster/miniapp-sdk 0.1.8+, @farcaster/quick-auth
- **Code Quality**: Biome 2.2+ (replaces ESLint + Prettier)
- **Styling**: Tailwind CSS 4.x with CSS variables for theming

### State Management Patterns

- **Local UI State**: React `useState`, `useReducer` for component-specific state
- **Global Client State**: Jotai atoms for cross-component shared state
- **Server/Async State**: TanStack Query (React Query) for data fetching, caching, mutations
- **Blockchain State**: Wagmi hooks (`useAccount`, `useConnect`, `useReadContract`, etc.)
- **Persistent State**: WXT Storage API (extension), localStorage (web, with caution)

### Prohibited Patterns

- ❌ CommonJS modules (except unavoidable legacy dependencies)
- ❌ Direct app-to-app dependencies (use `packages/libs` instead)
- ❌ Centralized data storage without blockchain backing for user content
- ❌ `any` types without documented justification
- ❌ CSS Modules or styled-components (use Tailwind utility classes)
- ❌ Mixing Ethers and Viem for same functionality (standardize on Viem)
- ❌ Storing private keys or mnemonics (use wallet connections only)

## Development Workflow

### File and Component Organization

- **File Naming**:
  - React components: PascalCase.tsx (`BookmarkForm.tsx`)
  - Utilities: camelCase.ts (`formatDate.ts`)
  - Hooks: useCamelCase.ts (`useDarkMode.ts`)
  - Types: PascalCase.ts or co-located with usage
  - API routes: kebab-case/route.ts (Next.js convention)
  - Config files: kebab-case.config.ts (`wxt.config.ts`)

- **Directory Naming**: Lowercase plural (`components/`, `utils/`, `hooks/`)

- **Import Organization**: External → Workspace → Relative, grouped logically

- **Component Structure**:
  - Shared components: `packages/libs/components/`
  - App-specific: within app's `components/` directory
  - Group by domain/feature, not by function type

### Feature Development Process

1. **Steering Review** (for architectural changes): Update `.agents/steering/` files if needed
2. **Specification** (for complex features): Use `/speckit.specify` workflow
3. **Planning** (for technical design): Use `/speckit.plan` for design artifacts
4. **Task Generation**: Use `/speckit.tasks` to create actionable task list
5. **Implementation**: Build in `packages/libs` first if shared, then app-specific code
6. **Validation**: Verify functionality across all consuming apps
7. **Commit**: Follow Conventional Commits format

### Code Quality Requirements

All code changes MUST:

- Pass TypeScript compilation with zero errors (`tsc --noEmit`)
- Pass Biome linting and formatting (`biome check`)
- Follow file naming and organization standards
- Include comprehensive type definitions for public APIs
- Document complex logic with JSDoc or inline comments
- Verify zero `any` types without explicit documented justification
- Work across all platforms that use the code (if in `packages/libs`)

### Dependency Management

- **App-specific dependencies**: Install in app's `package.json` (e.g., `cd apps/web && bun add package`)
- **Shared libraries**: Install in `packages/libs/package.json`
- **Development tools**: Install as workspace root devDependency (`bun add -d package` at root)
- **Version alignment**: Check peer dependency compatibility across monorepo before adding

### Branch and Commit Strategy

- **Feature branches**: Created automatically by spec workflow or manually for fixes
- **Branch naming**: Descriptive kebab-case (`backend-api`, `fix-wallet-connect`)
- **Commit format**: Conventional Commits (`feat:`, `fix:`, `docs:`, `chore:`, etc.)
- **Merging**: Squash commits when merging to `main` for clean history
- **Main branch**: MUST always be in deployable state

## Governance

### Constitution Authority

This constitution is the highest-level development governance document for the yo! project.
When conflicts arise between this constitution and other guidance (style guides, framework
docs, team preferences), this constitution takes precedence. Framework requirements that
conflict with principles require explicit exception documentation.

### Amendment Process

Constitution amendments require:

1. **Semantic version bump** following versioning policy below
2. **Sync Impact Report** documenting affected templates and propagation plan
3. **Template updates** to `.specify/templates/` to align with new principles
4. **Approval** before changes are enforced in development workflow
5. **Migration plan** if changes affect existing code (breaking changes)

### Versioning Policy

- **MAJOR** (X.0.0): Backward incompatible changes, removed principles, architectural
  redefinitions that invalidate existing patterns
- **MINOR** (0.X.0): New principles added, materially expanded guidance, new mandatory
  sections that don't break existing code
- **PATCH** (0.0.X): Clarifications, wording improvements, typo fixes, non-semantic
  refinements that don't change meaning

### Compliance and Enforcement

- All pull requests MUST be reviewed against this constitution
- Code reviews MUST verify compliance with principles and technology constraints
- Complexity and principle deviations MUST be justified with documented rationale in
  plan.md Complexity Tracking section
- Unjustified violations SHOULD be rejected during code review
- Constitution violations blocking development require amendment process, not workarounds

### Relationship to Steering Documents

Original steering files (`.agents/steering/product.md`, `tech.md`, `structure.md`) are
preserved for detailed context and historical reference. This constitution extracts and
formalizes the NON-NEGOTIABLE principles. Steering files provide additional context but do
not override constitution.

**Version**: 1.0.0 | **Ratified**: 2025-10-20 | **Last Amended**: 2025-10-20
