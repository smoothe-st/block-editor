# Building a framework-agnostic block editor from scratch

Creating a modern block editor that rivals Gutenberg while remaining completely independent requires careful architectural decisions, deep understanding of rich text editing challenges, and leveraging cutting-edge TypeScript patterns. This comprehensive plan synthesizes analysis of Gutenberg's proven architecture with modern framework-agnostic approaches to deliver a production-ready implementation roadmap.

## Gutenberg's architecture reveals critical design patterns to adopt and improve

WordPress Gutenberg represents seven years of production-hardened development serving millions of users. Its architecture provides invaluable lessons while highlighting opportunities for improvement in a greenfield implementation.

**Gutenberg's core architectural decisions** center around a modular, block-based system built on React with over 50 independent @wordpress/* packages. The editor uses Redux-inspired state management via @wordpress/data, employing stores with reducers, actions, selectors, and resolvers for declarative async data fetching. Crucially, **Gutenberg's serialization format uses HTML comments as block delimiters** (`<!-- wp:namespace/block-name {"attr":"value"} -->`), storing attributes as JSON within comments while maintaining HTML markup for backwards compatibility. This clever approach preserves WordPress's publishing model but introduces parsing complexity and ties the format to HTML structure.

The block system architecture revolves around **block.json as the canonical registration method**, supporting multiple attribute sources (comment delimiter, HTML attributes, text content, queries). Blocks follow an edit/save function lifecycle with React hooks like useBlockProps, while dynamic blocks utilize PHP render callbacks. The extensibility system provides JavaScript hooks (addFilter/addAction) and a SlotFill pattern for UI injection, enabling third-party developers to register custom blocks and extend editor behavior through registerPlugin and well-defined extension points.

**Key lessons from Gutenberg's architecture** include the power of modular package design for reusability, the necessity of schema-driven block definitions, and the value of comprehensive extensibility hooks. However, Gutenberg's deep coupling with React and WordPress-specific concepts presents opportunities for improvement. A framework-agnostic redesign can deliver **universal compatibility, simplified architecture without PHP dependencies, and modern TypeScript-first patterns** while preserving Gutenberg's proven block model and extensibility approach.

## Framework-agnostic architecture demands separation between logic and rendering

Building an editor that works seamlessly across React, Vue, Angular, and vanilla JavaScript requires inverting traditional component architecture. The solution lies in the **headless/core-shell pattern**: separating all business logic, state management, and document operations into a pure TypeScript core, then wrapping this core with thin framework-specific adapters.

**The headless approach mirrors successful libraries like TipTap**, which builds on ProseMirror's framework-agnostic foundation while providing @tiptap/react, @tiptap/vue, and @tiptap/angular packages. This pattern delivers extraordinary benefits: core logic gets written and tested once, framework adapters remain minimal and idiomatic, and adding new framework support becomes straightforward. The core engine operates purely on data structures and exposes event-driven APIs, while adapters handle framework-specific concerns like reactivity, lifecycle hooks, and component rendering.

**TypeScript 5.x provides powerful patterns for building extensible, type-safe plugin systems.** Template literal types enable strongly-typed event systems where event names and payloads maintain complete type safety. Conditional types and mapped types create flexible plugin APIs that adapt to configuration while preserving compile-time guarantees. The satisfies operator validates complex configurations without sacrificing literal type inference. Branded types prevent ID confusion across different entity types. These advanced patterns enable building plugin systems that feel dynamic at runtime while maintaining ironclad type safety.

The monorepo structure naturally emerges: **packages/core contains the framework-agnostic editor engine**, packages/react provides React hooks and components, packages/vue offers Vue composables, and packages/angular supplies Angular services and directives. Each framework adapter depends on core but remains independent of other adapters. This architecture ensures **maximum code reuse, clear separation of concerns, and predictable dependency graphs**.

## Modern editor architecture builds on battle-tested foundations

Deep analysis of contemporary editor frameworks reveals consensus around core architectural principles that your implementation must embrace. **ProseMirror stands as the most mature and robust foundation**, powering production editors serving billions of users. Its architecture employs immutable document models as persistent data structures, schema-driven validation ensuring documents maintain structural integrity, and a transaction system providing a single point for all document updates.

ProseMirror's four essential modules define a clean separation: prosemirror-model for document structure, prosemirror-state for editor state and transactions, prosemirror-view for UI rendering with efficient DOM reconciliation, and prosemirror-transform for document modification with invertible operations enabling undo/redo. This modular architecture delivers **proven reliability for complex editing scenarios** while supporting collaborative editing through operational transformation.

**For a modern block editor, TipTap's architecture provides the optimal reference pattern.** TipTap wraps ProseMirror with a significantly improved developer experience while maintaining the underlying robustness. Its extension-based system allows all functionality to be implemented as plugins, each defining nodes, marks, commands, and event handlers through a consistent API. The framework includes 100+ pre-built extensions ranging from basic text formatting to advanced features like collaboration via Yjs integration.

Alternative architectures reveal important trade-offs. **Lexical (Meta/Facebook) prioritizes performance and bundle size** at 22kb minified, using a declarative API with $-prefixed functions and strict immutability through editor.update() closures. Slate.js offers maximum customization through a plugin-first, schema-less architecture built specifically for React, making it ideal for highly customized implementations at the cost of framework lock-in. **For your requirements, the TipTap approach—ProseMirror foundation with modern API layer—offers the best balance** of proven reliability, excellent developer experience, and framework-agnostic compatibility.

## State management patterns determine editor performance and maintainability

Editor state architecture fundamentally shapes everything from performance characteristics to collaborative editing capabilities. **The immutable state approach emerges as the clear winner** for complex editors, where state never mutates and updates create new state objects through structural sharing. This pattern enables time-travel debugging, simplifies reasoning about state changes, and provides natural support for undo/redo through operation inversion.

**The command/transaction pattern proves universal across successful editor implementations.** Commands are pure functions with signature `(state, dispatch?) => boolean`, returning false if not applicable, dispatching a transaction if applicable, and chaining for complex behaviors. This pattern separates intent (the command) from execution (the transaction), enabling comprehensive testing, predictable state updates, and elegant composition of editing operations.

For framework adapters, **Zustand emerges as the optimal React state management solution** for 2024-2025. Its minimal boilerplate, elimination of provider components, and excellent performance through shallow selector optimization make it ideal for editor state. Integration with Immer middleware enables intuitive mutable-style updates while maintaining immutability under the hood. For Vue adapters, Vue 3's Composition API provides native reactivity, while Angular adapters benefit from RxJS observables for reactive state streams.

**Document serialization must support multiple formats with JSON as the primary storage format.** The JSON representation provides human readability, easy database storage, version control friendliness, and framework-agnostic portability. The recommended structure follows Notion-like block patterns:

```json
{
  "blocks": [
    {
      "id": "uuid-1",
      "type": "paragraph",
      "properties": { "align": "left" },
      "content": [
        { "type": "text", "text": "Hello ", "marks": [] },
        { "type": "text", "text": "world", "marks": [{ "type": "bold" }] }
      ],
      "children": []
    }
  ],
  "version": "1.0.0"
}
```

This structure maps naturally to block-based UI, supports arbitrary nesting, enables extensibility through custom block types, and validates easily against JSON schemas. Bidirectional Markdown conversion provides interoperability, while HTML serialization supports copy/paste and export scenarios.

## TypeScript tooling in 2025 delivers unprecedented developer experience

The modern TypeScript tooling landscape has matured dramatically, with several tools achieving production-ready status for building multi-framework libraries. **tsup emerges as the clear recommendation for most projects**, providing zero-configuration dual ESM/CJS output, built-in TypeScript declaration generation, and esbuild-powered builds that run 20-30x faster than traditional tsc compilation. Its 1M+ weekly downloads and battle-tested reliability make it the safe default choice.

**Complete package.json configuration for multi-framework distribution** requires careful attention to the exports field, which provides module encapsulation and precise control over entry points:

```json
{
  "name": "@editor/core",
  "type": "module",
  "main": "./dist/index.cjs",
  "module": "./dist/index.js",
  "types": "./dist/index.d.ts",
  "exports": {
    ".": {
      "import": {
        "types": "./dist/index.d.ts",
        "default": "./dist/index.js"
      },
      "require": {
        "types": "./dist/index.d.cts",
        "default": "./dist/index.cjs"
      }
    },
    "./react": {
      "import": "./dist/react.js",
      "require": "./dist/react.cjs"
    }
  },
  "sideEffects": false,
  "files": ["dist"]
}
```

The types condition must appear before default to ensure TypeScript finds declarations correctly. Setting `"sideEffects": false` enables tree-shaking for minimal bundle sizes. Multiple entry points ("./" for core, "./react" for React bindings) provide clean API surfaces.

**Monorepo management combines pnpm + Turborepo + Changesets** for optimal developer experience. pnpm delivers 40% faster installs and 85% disk space savings through content-addressable storage. Turborepo provides intelligent build caching, understanding task dependencies and executing only what's necessary. Changesets manages versioning and changelog generation across multiple packages with an elegant developer workflow: `pnpm changeset` to create version intentions, `pnpm changeset version` to update package.json files, and `pnpm changeset publish` to release to npm.

TypeScript 5.5+ introduces **isolatedDeclarations mode, dramatically accelerating declaration file generation** by requiring explicit types on public APIs. This constraint improves library design while enabling parallel declaration generation. TypeScript project references with `"composite": true` enable 50-70% faster incremental builds through precise dependency tracking and parallel compilation.

## Technical architecture: Core engine, block system, and framework adapters

The complete architectural design separates concerns into distinct layers, each with clear responsibilities and boundaries. **The core engine operates as a pure TypeScript library with zero framework dependencies**, managing document state, block registration, command execution, and event emission. This core exports factories, classes, and interfaces that framework adapters consume.

**Core engine responsibilities include:**

- **Document model**: Immutable tree structure of blocks with content and children arrays, each block having unique ID, type, properties object, and optional parent/children relationships
- **Block registry**: Type-safe registration system for block definitions including schema validation, default properties, serialization logic, and validation rules
- **Transaction system**: Batched updates through transaction objects that accumulate changes, validate against schema, emit events before commit, and apply atomically
- **Event system**: Type-safe event emitter with event name/payload mapping, synchronous and asynchronous handlers, subscription management with automatic cleanup, and wildcard event listeners for debugging
- **Command registry**: Centralized command system with type-safe command definitions, before/after hooks, undo/redo support through operation inversion, and composition support for complex operations
- **Selection manager**: Position-based selection tracking, range operations (extend, collapse, contains), multi-selection support for advanced editing, and cross-block selection handling
- **Plugin system**: Extension points throughout the lifecycle, priority-based plugin execution, dependency resolution between plugins, and sandboxed plugin contexts

**Block system architecture** defines the contract between core and blocks. Each block implements a strict interface:

```typescript
interface BlockDefinition<Props = any> {
  name: string;
  version: string;
  category: string;
  
  schema: {
    properties: Record<string, PropertySchema>;
    contentModel: 'inline' | 'block' | 'mixed' | 'none';
    allowedChildren?: string[];
    allowedMarks?: string[];
  };
  
  serialize(block: Block): any;
  deserialize(data: any): Block;
  validate(block: Block): ValidationResult;
  
  commands?: CommandDefinition[];
  keymap?: KeymapDefinition[];
}
```

This schema-driven approach ensures **compile-time type safety, runtime validation, and automatic API documentation generation**. The contentModel property determines whether blocks contain inline text, nested blocks, both, or neither, enabling proper nesting rules and editing behavior.

**Framework adapters provide idiomatic bindings** for each environment. The React adapter exports custom hooks that bridge core functionality:

```typescript
// React adapter pattern
export function useEditor(config: EditorConfig) {
  const [editor] = useState(() => createEditor(config));
  const [state, setState] = useState(editor.getState());
  
  useEffect(() => {
    return editor.subscribe((newState) => {
      setState(newState);
    });
  }, [editor]);
  
  return { editor, state };
}

export function useBlock(blockId: string) {
  const { editor, state } = useEditorContext();
  const block = useMemo(
    () => state.document.getBlock(blockId),
    [state.document, blockId]
  );
  
  const updateBlock = useCallback((updates: Partial<Block>) => {
    editor.updateBlock(blockId, updates);
  }, [editor, blockId]);
  
  return { block, updateBlock };
}
```

Vue and Angular adapters follow similar patterns using composables and services respectively, maintaining framework conventions while exposing identical core functionality.

## Extensibility system enables unlimited customization

A truly extensible editor requires multiple extension points working in harmony. **The plugin system architecture employs a priority-based execution model** where plugins register at specific lifecycle stages: initialization, block registration, command registration, transaction processing, rendering, and serialization.

**Plugin interface definition provides complete lifecycle access:**

```typescript
interface Plugin {
  name: string;
  version: string;
  dependencies?: string[];
  priority?: number;
  
  initialize?(editor: Editor): void | Promise<void>;
  
  transformBlock?(block: Block, context: Context): Block;
  transformTransaction?(transaction: Transaction): Transaction;
  transformSelection?(selection: Selection): Selection;
  
  commands?: Record<string, Command>;
  keymap?: KeymapDefinition[];
  
  serialize?(state: any): any;
  deserialize?(data: any): any;
  
  shutdown?(): void | Promise<void>;
}
```

This comprehensive interface enables plugins to **intercept and modify behavior at every stage** while maintaining type safety through TypeScript generics. The transform functions implement the middleware pattern, allowing plugins to inspect, modify, or even abort operations.

**The hook/filter system complements plugins with granular control:**

```typescript
// Event-driven hooks
editor.hooks.add('beforeInsertBlock', (block, context) => {
  // Validate, transform, or abort
  if (!isValid(block)) return false;
  return block;
});

editor.hooks.add('afterTransactionCommit', (transaction, prevState) => {
  // React to changes
  saveToDatabase(editor.getState());
});

// Filter-based transforms
editor.filters.add('serializeBlock', (serialized, block) => {
  // Add custom data
  return { ...serialized, metadata: getMetadata(block) };
});
```

This dual system provides **high-level plugins for major features and fine-grained hooks for surgical modifications**. Priority ordering ensures predictable execution when multiple plugins transform the same data.

**Custom block registration demonstrates the extension pattern:**

```typescript
const imageBlock = editor.blocks.register({
  name: 'image',
  schema: {
    properties: {
      src: { type: 'string', required: true },
      alt: { type: 'string', default: '' },
      width: { type: 'number', default: null },
      caption: { type: 'string', default: '' }
    },
    contentModel: 'none'
  },
  
  commands: {
    insertImage: (src: string, alt?: string) => ({ state, dispatch }) => {
      const block = createBlock('image', { src, alt });
      dispatch(state.tr.insertBlock(block));
      return true;
    }
  },
  
  validate(block) {
    if (!isValidUrl(block.properties.src)) {
      return { valid: false, errors: ['Invalid image URL'] };
    }
    return { valid: true };
  }
});
```

This registration returns a typed block handle enabling **autocomplete for block-specific operations** while maintaining the generic block interface.

## Data model and serialization handle persistence and interoperability

The document data model balances flexibility with structure through a hybrid approach. **The core document uses a recursive block structure** where each block can contain inline content (text with marks) and/or child blocks, enabling both traditional rich text editing and modern block-based layouts.

**Complete document type definitions:**

```typescript
interface Document {
  version: string;
  blocks: Block[];
  metadata: {
    created: number;
    modified: number;
    author?: string;
    title?: string;
    [key: string]: any;
  };
}

interface Block {
  id: string;
  type: string;
  properties: Record<string, any>;
  content: InlineContent[];
  children: Block[];
  metadata?: BlockMetadata;
}

interface InlineContent {
  type: 'text' | 'inline-block';
  text?: string;
  marks?: Mark[];
  properties?: Record<string, any>;
}

interface Mark {
  type: string;
  properties?: Record<string, any>;
}
```

This structure **maps cleanly to both tree-based editing models (like ProseMirror) and component-based rendering**, enabling efficient implementations across different frameworks. The separation of properties (block configuration) from content (actual text/nested blocks) provides clear boundaries for editing operations.

**Serialization strategy prioritizes JSON as the canonical format** with deterministic serialization ensuring identical input produces identical output for reliable diffing and version control. The serializer implements:

```typescript
class DocumentSerializer {
  serialize(document: Document): string {
    return JSON.stringify(document, null, 2);
  }
  
  deserialize(json: string): Document {
    const data = JSON.parse(json);
    return this.validate(data) 
      ? this.migrate(data)
      : throw new Error('Invalid document');
  }
  
  private validate(data: any): boolean {
    // JSON Schema validation
  }
  
  private migrate(data: any): Document {
    // Handle version migrations
  }
}
```

**Additional serialization formats extend the base system.** Markdown conversion provides interoperability with markdown-based tools, using the remark/unified ecosystem for parsing and generation. HTML serialization supports clipboard operations and export, carefully sanitizing inputs and preserving semantic structure. A custom binary format could optimize for large documents, though JSON suffices for most use cases.

The serialization system **implements a visitor pattern for extensibility**, allowing plugins to register custom serializers for their block types. This ensures third-party blocks serialize correctly without modifying core code.

## Accessibility and performance require deliberate design choices

Building an accessible editor demands adherence to WCAG 2.1 Level AA standards throughout the implementation. **The editor chrome (toolbars, panels, controls) must implement proper ARIA patterns**: toolbar role for button groups, menu/menuitem for dropdowns, and dialog for modal overlays. Each interactive element requires accessible names, keyboard navigation, and screen reader announcements for state changes.

**The editing surface itself presents unique accessibility challenges.** The contenteditable region should use `role="textbox"` with `aria-multiline="true"`, though complex block structures may warrant custom ARIA implementations. Keyboard navigation must support standard text editing shortcuts (Ctrl+B for bold, etc.) while adding block-specific operations (Alt+Shift+Arrow to move blocks). The selection and focus management system must maintain ARIA-compliant focus states, announce selection changes to screen readers, and provide visual focus indicators meeting 3:1 contrast ratios.

**Block-specific accessibility patterns include:**

- **Images**: alt text validation, decorative vs. informative distinction, and caption support
- **Tables**: proper table markup with thead/tbody/th, scope attributes for headers, and caption/summary
- **Lists**: semantic ul/ol/li markup, proper nesting, and list style announcements
- **Headings**: enforcing heading level hierarchy, providing document outline navigation
- **Links**: descriptive link text requirements, external link indicators, and keyboard activation

**Performance optimization centers on efficient DOM updates and state management.** Virtual scrolling becomes essential for documents exceeding 500 blocks, rendering only visible blocks plus a buffer. The implementation tracks viewport position, calculates visible range, maintains a pool of recycled block components, and handles smooth scrolling with intersection observers.

**Render optimization employs multiple strategies:** memoization of expensive renders using React.memo or Vue's shallowRef, debouncing of autosave operations (300-500ms delay), batching of state updates through transactions, and lazy loading of heavy blocks like embeds and code editors. The editor should implement **progressive enhancement**, loading a basic editor immediately then asynchronously loading advanced features like spell check, collaborative cursors, and AI assistance.

Memory management becomes critical for long editing sessions. The implementation must limit undo/redo history depth (default 100 steps), clear detached DOM nodes promptly, avoid closure memory leaks in event handlers, and implement garbage collection of abandoned blocks. Performance monitoring with Web Vitals tracks First Contentful Paint (\<1.8s), Time to Interactive (\<3.8s), and Cumulative Layout Shift (\<0.1).

## Step-by-step implementation plan delivers systematic progress

**Phase 1: Foundation (Weeks 1-2)** establishes the project infrastructure and core types. Initialize the monorepo with pnpm workspaces, create packages for core, react, vue, and angular, configure TypeScript 5.5+ with project references and isolatedDeclarations, setup tsup for building all packages, and configure Vitest for testing. Define core TypeScript interfaces for Document, Block, Transaction, Selection, Command, and Plugin types. Implement the basic document model with block creation, tree traversal, and serialization to/from JSON.

**Phase 2: Transaction System (Weeks 3-4)** builds the state management foundation. Implement the Transaction class for batched updates with methods insertBlock, deleteBlock, updateBlock, and moveBlock. Create the command system with command registration, execution, and composition. Build undo/redo functionality through operation inversion, storing inverse operations for each transaction. Implement the event system with typed event emitter, subscription management, and before/after hooks. Add comprehensive tests for all transaction operations and edge cases.

**Phase 3: Block Registry (Weeks 5-6)** enables custom block types. Implement block registration with schema validation using JSON Schema, default property generation, and type checking. Create built-in block types including paragraph (basic text), heading (levels 1-6), list (ordered/unordered), and image (with src/alt/caption). Build the block validation system that checks against schema, validates nesting rules, and provides detailed error messages. Implement block serialization with version support for future migrations.

**Phase 4: React Adapter (Weeks 7-9)** delivers the first framework implementation. Create React hooks useEditor, useBlock, useSelection, and useCommand that subscribe to state changes and re-render efficiently. Build React components for Editor (root container), Block (individual block renderer), Toolbar (formatting controls), and Inspector (block settings panel). Implement the rendering system with contenteditable for text blocks, custom renderers for complex blocks, and efficient DOM reconciliation. Add keyboard shortcuts using useKeyboard hook with configurable keymaps.

**Phase 5: Rich Text Editing (Weeks 10-12)** adds formatting capabilities. Implement inline marks for bold, italic, underline, strikethrough, code, and links. Build mark application commands that toggle marks on selection, merge adjacent marks, and handle selection boundaries. Create formatting toolbar with buttons, keyboard shortcuts, and mark state indicators. Add paste handling that parses HTML and plain text, converts to internal format, and inserts at cursor. Implement drag-and-drop for text, blocks, and external content.

**Phase 6: Plugin System (Weeks 13-14)** enables extensibility. Implement plugin registration and lifecycle management with initialization and shutdown hooks. Create plugin API with access to editor, document, commands, and events. Build transform pipelines for blocks, transactions, and serialization. Develop example plugins including auto-save (debounced persistence), word count (live statistics), and mentions (@-style autocomplete). Document plugin development with TypeScript templates and examples.

**Phase 7: Vue and Angular Adapters (Weeks 15-17)** deliver multi-framework support. Create Vue composables (useEditor, useBlock) using Vue 3 Composition API with reactive state and automatic cleanup. Build Vue components with single-file component structure and proper TypeScript types. Implement Angular services (EditorService, BlockService) using RxJS observables and Angular dependency injection. Create Angular components and directives with proper change detection and lifecycle management. Ensure feature parity across all framework adapters.

**Phase 8: Collaboration (Weeks 18-20)** adds real-time editing. Integrate Yjs for CRDT-based collaboration with Y.Doc document binding and awareness protocol for cursors. Implement collaborative cursor rendering showing user names, colors, and selections. Build conflict resolution for concurrent edits with automatic merging and manual conflict UI when needed. Add offline support with local changes queue and sync on reconnect. Create collaboration server using y-websocket or y-webrtc.

**Phase 9: Testing & Documentation (Weeks 21-22)** ensures quality. Write comprehensive unit tests for all core functions with 90%+ coverage. Create integration tests for multi-framework scenarios testing the same features across React, Vue, and Angular. Build end-to-end tests using Playwright for user workflows including typing, formatting, and block operations. Write documentation covering architecture guide, API reference (auto-generated from TSDoc), framework-specific guides, and plugin development tutorial. Create interactive examples with CodeSandbox/StackBlitz for each framework.

**Phase 10: Performance & Polish (Weeks 23-24)** optimizes the experience. Implement virtual scrolling for large documents with intersection observer and recycled block pool. Add performance monitoring using Web Vitals and custom metrics. Optimize bundle size through code splitting, tree shaking, and dynamic imports. Conduct accessibility audit with axe-core and manual testing with screen readers. Perform load testing with documents containing 1000+ blocks and concurrent users. Release beta version with documentation site and migration guides.

## Project structure organizes code for maintainability and clarity

The complete monorepo structure separates concerns while maintaining clear dependencies:

```
block-editor/
├── .changeset/                 # Version management
├── .github/
│   └── workflows/
│       ├── ci.yml             # Test and build
│       └── release.yml        # Automated publishing
├── packages/
│   ├── core/                  # Framework-agnostic engine
│   │   ├── src/
│   │   │   ├── document/      # Document model
│   │   │   │   ├── block.ts
│   │   │   │   ├── document.ts
│   │   │   │   └── selection.ts
│   │   │   ├── transaction/   # State management
│   │   │   │   ├── transaction.ts
│   │   │   │   ├── command.ts
│   │   │   │   └── history.ts
│   │   │   ├── blocks/        # Block system
│   │   │   │   ├── registry.ts
│   │   │   │   ├── validation.ts
│   │   │   │   └── built-in/
│   │   │   ├── plugins/       # Plugin system
│   │   │   │   ├── plugin.ts
│   │   │   │   └── manager.ts
│   │   │   ├── events/        # Event system
│   │   │   │   └── emitter.ts
│   │   │   ├── serialization/ # Persistence
│   │   │   │   ├── json.ts
│   │   │   │   └── markdown.ts
│   │   │   └── index.ts
│   │   ├── tests/
│   │   ├── package.json
│   │   └── tsup.config.ts
│   ├── react/                 # React bindings
│   │   ├── src/
│   │   │   ├── hooks/
│   │   │   │   ├── useEditor.ts
│   │   │   │   ├── useBlock.ts
│   │   │   │   └── useSelection.ts
│   │   │   ├── components/
│   │   │   │   ├── Editor.tsx
│   │   │   │   ├── Block.tsx
│   │   │   │   └── Toolbar.tsx
│   │   │   ├── context/
│   │   │   │   └── EditorContext.tsx
│   │   │   └── index.ts
│   │   ├── package.json
│   │   └── tsup.config.ts
│   ├── vue/                   # Vue bindings
│   │   ├── src/
│   │   │   ├── composables/
│   │   │   ├── components/
│   │   │   └── index.ts
│   │   └── package.json
│   ├── angular/               # Angular bindings
│   │   ├── src/
│   │   │   ├── services/
│   │   │   ├── components/
│   │   │   └── public-api.ts
│   │   └── package.json
│   └── plugins/               # Official plugins
│       ├── autosave/
│       ├── mentions/
│       └── collaboration/
├── apps/
│   ├── docs/                  # Documentation site
│   ├── playground-react/      # React examples
│   ├── playground-vue/        # Vue examples
│   └── playground-angular/    # Angular examples
├── pnpm-workspace.yaml
├── turbo.json
├── tsconfig.base.json
├── vitest.config.ts
└── package.json
```

This structure **maintains clear boundaries between core and adapters**, enables independent versioning of packages, simplifies testing through isolated packages, and scales to dozens of packages without confusion.

## Testing strategy ensures reliability across frameworks

Comprehensive testing requires multiple layers validating different aspects. **Unit tests using Vitest** cover core functionality with fast, focused tests for document model operations, transaction processing, block validation, serialization/deserialization, command execution, and plugin lifecycle. These tests achieve 90%+ code coverage and run in milliseconds, providing rapid feedback during development.

**Integration tests validate framework adapters** by testing the same scenarios across React, Vue, and Angular implementations. Each test suite verifies that editor initialization creates proper state, block operations update correctly across framework boundaries, selection management maintains consistency, keyboard shortcuts work identically, and plugins function across all frameworks. These tests use framework-specific testing utilities (@testing-library/react, @vue/test-utils, Angular TestBed) while asserting identical outcomes.

**End-to-end tests using Playwright** validate complete user workflows in real browsers. Critical scenarios include creating a new document and adding various block types, formatting text with bold, italic, and other marks, using keyboard shortcuts for common operations, copying and pasting content from external sources, saving and loading documents with persistence, and collaborative editing with multiple users. These tests catch integration issues, browser-specific bugs, and accessibility violations.

**Performance testing establishes baselines** for key metrics including initial load time, typing latency, render time for 1000-block documents, memory usage during extended sessions, and collaboration sync latency. Automated performance tests run in CI, failing builds that regress beyond acceptable thresholds. This ensures performance remains a first-class concern throughout development.

## Build and deployment configuration enables continuous delivery

The build configuration uses tsup for maximum performance and simplicity. **Core package tsup.config.ts:**

```typescript
import { defineConfig } from 'tsup';

export default defineConfig({
  entry: ['src/index.ts'],
  format: ['cjs', 'esm'],
  dts: { resolve: true },
  splitting: false,
  sourcemap: true,
  clean: true,
  treeshake: true,
  external: [],
  outExtension({ format }) {
    return { js: format === 'cjs' ? '.cjs' : '.js' };
  },
});
```

**Framework adapter configurations** mark frameworks as external dependencies, preventing bundling of React/Vue/Angular into the adapter packages. The React adapter adds `external: ['react', 'react-dom']`, Vue adapter adds `external: ['vue']`, and Angular marks `@angular/*` packages as external.

**Turborepo configuration orchestrates builds** across packages with intelligent caching and parallel execution:

```json
{
  "pipeline": {
    "build": {
      "dependsOn": ["^build"],
      "outputs": ["dist/**"],
      "cache": true
    },
    "test": {
      "dependsOn": ["build"],
      "cache": true
    },
    "lint": {
      "cache": true
    }
  }
}
```

The `^build` dependency ensures packages build in dependency order, while aggressive caching prevents rebuilding unchanged packages.

**GitHub Actions automates the entire workflow** from pull request validation to npm publishing. The CI workflow runs on every pull request, installing dependencies with pnpm, running linting and type checking across all packages, executing tests with coverage reports, building all packages, and validating package.json exports with publint. The release workflow triggers on pushes to main, performs all CI checks, runs changeset version to update packages, builds production bundles, and publishes to npm with provenance attestation.

**Package distribution follows modern best practices.** Each package publishes with dual ESM/CJS outputs, TypeScript declarations with source maps, valid exports field configuration, zero side effects declaration for tree-shaking, and npm provenance for supply chain security. Pre-publish validation catches common mistakes using publint to validate exports and arethetypeswrong to verify type compatibility.

## Creating production-ready editor software requires balancing complexity and usability

Building a block editor that rivals Gutenberg while remaining framework-agnostic represents significant engineering investment. This plan provides a **realistic 24-week roadmap delivering a production-ready editor** with comprehensive features, multi-framework support, and extensibility.

**Critical success factors include** starting with a solid foundation in ProseMirror or similar proven technology, maintaining strict separation between core logic and framework bindings, designing extensibility from day one rather than retrofitting it later, testing rigorously across frameworks to ensure true compatibility, documenting comprehensively for both users and plugin developers, and monitoring performance continuously to prevent regressions.

The architecture described here **combines battle-tested patterns from Gutenberg and modern editors with cutting-edge TypeScript practices**, creating a truly framework-agnostic solution that works seamlessly across the JavaScript ecosystem. By following this plan systematically, you'll build an editor that developers love to use and extend, that performs excellently at scale, and that remains maintainable as your project grows.