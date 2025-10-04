# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

This is a framework-agnostic block editor inspired by WordPress Gutenberg, designed to work seamlessly across React, Vue, Angular, and vanilla JavaScript. The architecture separates business logic (core) from framework-specific bindings using a headless/core-shell pattern.

## Project Status

This repository is currently in the **planning phase**. The `plans/` directory contains comprehensive architectural specifications:
- `block_editor_full.md` - Complete architecture and 24-week implementation roadmap
- `block_editor_phase1.md` - Detailed Phase 1 implementation guide (foundation)

**Important**: No implementation exists yet. All code generation should follow the exact patterns and architecture specified in these planning documents.

## Architecture Pattern

### Headless Core + Framework Adapters

The project follows a strict separation pattern:

1. **@editor/core** - Pure TypeScript, zero dependencies
   - Document model (immutable blocks, tree structure)
   - Transaction system (commands, undo/redo)
   - Block registry (schema-driven registration)
   - Plugin system (extensibility hooks)
   - Serialization (JSON + HTML comment-based format)

2. **Framework Adapters** - Thin wrappers around core
   - `@editor/react` - React hooks and components
   - `@editor/vue` - Vue composables
   - `@editor/angular` - Angular services and directives

### Key Design Principles

- **Immutability**: All state is immutable; updates create new instances
- **Transaction-based**: All document changes go through transactions
- **Schema-driven**: Blocks defined via JSON schema with validation
- **Type-safe**: TypeScript 5.5+ with `isolatedDeclarations`
- **Framework-agnostic**: Core logic works everywhere

## Technology Choices

### Monorepo Setup
- **Package Manager**: pnpm with workspaces
- **Build Tool**: tsup (esbuild-based, dual ESM/CJS output)
- **Testing**: Vitest with projects configuration
- **TypeScript**: 5.5+ with project references and `isolatedDeclarations`

### TypeScript Configuration
- Must use `isolatedDeclarations: true` (requires explicit return types)
- All packages use `composite: true` for project references
- Target: ES2022
- Module: NodeNext

### Package Structure
```
packages/
├── core/          Framework-agnostic engine
├── react/         React bindings
├── vue/           Vue bindings
├── angular/       Angular bindings
├── tsconfig/      Shared TypeScript config
└── eslint-config/ Shared ESLint config
```

## Serialization Format

The editor uses **HTML comment-based serialization** inspired by Gutenberg:

```html
<!-- wp:type {"attribute":"value"} -->
<p>Content here</p>
<!-- /wp:type -->
```

This format:
- Is human-readable in version control
- Degrades gracefully (renders as HTML with comments)
- Embeds structured metadata as JSON
- Maintains backward compatibility

JSON is also supported for storage/transport.

## Core Type System

### Block Structure
```typescript
interface BlockInstance {
  readonly id: BlockId
  readonly type: BlockType
  readonly attributes: BlockAttributes
  readonly children: BlockInstance[]
  readonly innerHTML: string
  readonly index: number
  readonly parentId: BlockId | null
}
```

### Document Model
- Tree structure with root blocks
- Each block can have children (nesting)
- Fast O(1) lookups via internal block map
- Tree traversal methods (ancestors, siblings, depth)

### Transaction System
- Operations: insert, remove, update, move
- Atomic batched updates
- Supports undo/redo via operation inversion
- Event emission before/after commit

## Development Workflow

### Building
```bash
# Build all packages
pnpm build

# Build specific package
pnpm --filter @editor/core build

# Watch mode
pnpm dev
```

### Testing
```bash
# Run all tests
pnpm test

# Watch mode
pnpm test:watch

# Coverage
pnpm test:coverage

# UI mode
pnpm test:ui
```

### Type Checking
```bash
# Check all packages
pnpm typecheck
```

## Implementation Guidelines

### When Creating Core Functionality

1. **Always use explicit return types** (required by `isolatedDeclarations`)
```typescript
// Good
export function createBlock(type: string): BlockInstance { ... }

// Bad (will fail)
export function createBlock(type: string) { ... }
```

2. **Make everything immutable**
```typescript
// Good
class Block implements BlockInstance {
  readonly id: string
  // ... all readonly properties
}

// Bad
class Block {
  id: string  // Mutable
}
```

3. **Use transactions for all updates**
```typescript
// Good
const transaction = createTransaction([
  { type: 'insert', blockId: '...', ... }
])
applyTransaction(document, transaction)

// Bad
document.blocks.push(newBlock)  // Direct mutation
```

### When Creating Framework Adapters

1. **Keep adapters thin** - all logic belongs in core
2. **Use framework idioms** (hooks for React, composables for Vue, services for Angular)
3. **Subscribe to core state changes** - don't duplicate state

Example React adapter pattern:
```typescript
export function useEditor(config: EditorConfig) {
  const [editor] = useState(() => createEditor(config))
  const [state, setState] = useState(editor.getState())

  useEffect(() => {
    return editor.subscribe(newState => {
      setState(newState)
    })
  }, [editor])

  return { editor, state }
}
```

### Package Configuration

All packages must have:
- Proper `exports` field with types before default
- `"type": "module"` in package.json
- `"sideEffects": false` for tree-shaking
- Dual ESM/CJS output (`.mjs` and `.cjs`)

## Plugin System

Plugins can extend the editor at multiple points:
- Register custom blocks
- Add commands
- Transform transactions
- Hook into lifecycle events
- Provide custom serializers

Plugin interface:
```typescript
interface Plugin {
  name: string
  version: string
  dependencies?: string[]
  priority?: number
  initialize?(editor: Editor): void | Promise<void>
  transformBlock?(block: Block): Block
  transformTransaction?(tx: Transaction): Transaction
  commands?: Record<string, Command>
  shutdown?(): void | Promise<void>
}
```

## Testing Strategy

### Core Package Tests
- Unit tests for all document operations
- Serialization round-trip tests
- Transaction validation tests
- 90%+ code coverage target

### Framework Adapter Tests
- Integration tests using framework test utils
- Verify identical behavior across frameworks
- Test React hooks, Vue composables, Angular services separately

### Test File Naming
- `*.test.ts` for unit tests
- `*.spec.ts` for integration tests (Angular convention)

## References

For detailed implementation steps, consult:
- **Phase 1 (Foundation)**: `plans/block_editor_phase1.md`
  - Monorepo setup
  - TypeScript configuration
  - Core types and document model
  - Serialization system
  - Initial tests

- **Full Roadmap**: `plans/block_editor_full.md`
  - Complete 24-week plan
  - All architectural decisions
  - Extension points
  - Performance considerations

## Important Constraints

1. **No framework dependencies in core** - @editor/core must remain pure TypeScript
2. **All state is immutable** - never mutate existing objects
3. **Explicit return types required** - due to `isolatedDeclarations`
4. **HTML comment serialization** - maintain compatibility with this format
5. **Schema-driven blocks** - all blocks need attribute schemas
