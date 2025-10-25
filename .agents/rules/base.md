# Claude Code Spec-Driven Development

Speckit-based Spec Driven Development implementation using Claude Code slash commands, hooks and agents.

## Project Context

### Paths
- Constitution: `.specify/memory/constitution.md`
- Specs: Feature branches + `.specify/` (per feature)
- Templates: `.specify/templates/`
- Commands: `.agents/commands/` (speckit commands)
- Legacy: `.agents/steering/` (preserved for reference), `.agents/specs/` (kiro specs)

### Constitution vs Specification

**Constitution** (`.specify/memory/constitution.md`) - Project-wide NON-NEGOTIABLE principles and governance
**Specifications** (feature branches) - Individual feature requirements and implementation plans

### Active Specifications
- New features: Use speckit workflow

## Development Guidelines
- Think in English, generate responses in English
- Follow constitution principles (TypeScript-first, Blockchain-native, Monorepo isolation)

## Workflow

### Phase 0: Constitution (Optional)
`/speckit.constitution` - Create/update project constitution from steering files or principles

Note: Constitution defines NON-NEGOTIABLE principles. Update when adding new architectural constraints or governance rules.

### Phase 1: Specification Creation
1. `/speckit.specify [feature description]` - Create feature specification
   - Generates short-name branch automatically
   - Creates spec.md with user stories (P1, P2, P3...)
   - Interactive clarification for unclear requirements
   - Quality checklist validation

2. `/speckit.clarify` - (Optional) Identify and resolve underspecified areas in spec.md
   - Asks up to 5 targeted clarification questions
   - Encodes answers back into specification

### Phase 2: Technical Planning
3. `/speckit.plan` - Generate technical implementation plan
   - Phase 0: Research (resolve technical unknowns)
   - Phase 1: Design artifacts (data-model.md, contracts/, quickstart.md)
   - Constitution check validation

4. `/speckit.analyze` - (Optional) Cross-artifact consistency check
   - Validates spec.md, plan.md, tasks.md alignment
   - Identifies gaps and inconsistencies

### Phase 3: Task Generation
5. `/speckit.tasks` - Generate actionable task list
   - Organized by user story (independently testable)
   - Dependency-ordered with parallel opportunities
   - Checklist format: `[TaskID] [P?] [Story] Description`

### Phase 4: Implementation
6. `/speckit.implement` - Execute tasks from tasks.md
   - Processes tasks in order
   - Marks completed tasks
   - Follows constitution principles

### Phase 5: Progress Tracking
- Check spec.json in feature directory for current phase
- Review tasks.md for task completion status

## Development Rules
1. **Follow constitution**: All development MUST comply with `.specify/memory/constitution.md`
2. **Spec-first workflow**: Specify → (Clarify) → Plan → (Analyze) → Tasks → Implement
3. **Quality validation**: Specifications must pass quality checklist before planning
4. **Independent user stories**: Each story should be testable and valuable independently
5. **Task tracking**: Mark tasks as completed when working on them
6. **Constitution checks**: Plans must pass constitution validation gates
7. **Branch per feature**: Each spec creates a new feature branch automatically

## Constitution Principles

The yo! project constitution defines 5 NON-NEGOTIABLE principles:

1. **Monorepo Workspace Isolation** - Independent apps sharing through packages/libs
2. **TypeScript-First with Strict Type Safety** - Strict mode, no `any` without justification
3. **Blockchain-Native Architecture** - EAS attestations as source of truth
4. **Shared Library Pattern** - Code reuse through packages/libs
5. **Modern ESM-Only Module System** - Future-proof module system

See `.specify/memory/constitution.md` for full details including:
- Technology Stack (Bun, Next.js, WXT, Viem/Wagmi, Base)
- Development Workflow (file organization, code quality, dependency management)
- Governance (amendment process, compliance enforcement)

### Steering Files (Legacy)

Original steering files preserved for reference:
- `.agents/steering/product.md` - Product context and business objectives
- `.agents/steering/tech.md` - Technology stack and architectural decisions
- `.agents/steering/structure.md` - File organization and code patterns

These provide detailed context but are superseded by the constitution for governance.

## Speckit vs Kiro

**Migration Status**: Migrating from kiro to speckit

| Aspect     | Kiro (Legacy)                  | Speckit (Current)                            |
| ---------- | ------------------------------ | -------------------------------------------- |
| Location   | `.agents/specs/[feature]/`     | Feature branches                             |
| Commands   | `/kiro:spec-*`                 | `/speckit.*`                                 |
| Workflow   | init→requirements→design→tasks | specify→plan→tasks→implement                 |
| Governance | steering files                 | constitution.md                              |
| Documents  | requirements.md, design.md     | spec.md, plan.md, research.md, data-model.md |

**For backend-api**: Continue with kiro commands or re-specify with speckit for better workflow

