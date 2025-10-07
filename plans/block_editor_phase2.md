# Phase 2 Implementation Plan: Transaction System & State Management

## Overview

Phase 2 establishes the critical state management infrastructure that bridges the immutable document model (Phase 1) with user interactions. This phase implements the EditorController as the central coordination point, a robust transaction system with operation handlers, comprehensive history management with undo/redo, a type-safe event system, and a command registry for extensible operations.

## Core Deliverables

### 1. EditorController Class

- Central state manager coordinating all editor operations
- Public API for state queries and updates
- Transaction processing pipeline
- Event emission and subscription management

### 2. Transaction System

- Complete operation implementations (insert, remove, update, move)
- Operation validation and error handling
- Transaction batching and atomic application
- Operation inversion for undo support

### 3. History Management

- Transaction-based history tracking
- Undo/redo with proper stack management
- Time-based transaction grouping
- Memory-efficient history storage

### 4. Event System

- Type-safe event emitter with generics
- Before/after hooks for all operations
- Subscription management with automatic cleanup
- Debug mode with wildcard listeners

### 5. Command Registry

- Centralized command registration
- Type-safe command execution
- Command composition and chaining
- Keyboard shortcut mapping foundation

## Detailed Implementation Plan

### Week 3: Core Infrastructure

#### Day 1-2: EditorController Foundation

**File: `packages/core/src/editor/EditorController.ts`**

```typescript
import type {
  Document,
  Transaction,
  EditorState,
  EditorConfig,
  ChangeListener,
  EditorPlugin,
} from "../types/index.js";
import { DocumentModel } from "../document/Document.js";
import { EventEmitter } from "../events/EventEmitter.js";
import { TransactionProcessor } from "../transaction/TransactionProcessor.js";
import { HistoryManager } from "../history/HistoryManager.js";
import { CommandRegistry } from "../commands/CommandRegistry.js";

export class EditorController {
  private state: EditorState;
  private eventEmitter: EventEmitter;
  private transactionProcessor: TransactionProcessor;
  private historyManager: HistoryManager;
  private commandRegistry: CommandRegistry;
  private plugins: Map<string, EditorPlugin>;
  private isProcessingTransaction: boolean = false;

  constructor(config: EditorConfig = {}) {
    // Initialize with empty document or provided initial state
    this.state = this.initializeState(config);

    // Initialize subsystems
    this.eventEmitter = new EventEmitter();
    this.transactionProcessor = new TransactionProcessor(this.eventEmitter);
    this.historyManager = new HistoryManager(config.history);
    this.commandRegistry = new CommandRegistry();
    this.plugins = new Map();

    // Register built-in commands
    this.registerBuiltInCommands();

    // Initialize plugins if provided
    if (config.plugins) {
      this.initializePlugins(config.plugins);
    }
  }

  // Public API
  public getState(): Readonly<EditorState> {
    return Object.freeze({ ...this.state });
  }

  public getDocument(): Readonly<Document> {
    return this.state.document;
  }

  public dispatch(transaction: Transaction): void {
    if (this.isProcessingTransaction) {
      throw new Error(
        "Cannot dispatch transaction while processing another transaction"
      );
    }

    this.processTransaction(transaction);
  }

  public subscribe(listener: ChangeListener): () => void {
    return this.eventEmitter.on("state:change", listener);
  }

  public executeCommand(name: string, ...args: any[]): boolean {
    return this.commandRegistry.execute(name, this, ...args);
  }

  // Transaction processing
  private async processTransaction(transaction: Transaction): Promise<void> {
    this.isProcessingTransaction = true;

    try {
      // Emit before event
      const shouldProceed = await this.eventEmitter.emit("transaction:before", {
        transaction,
        state: this.state,
      });

      if (!shouldProceed) {
        return;
      }

      // Validate transaction
      const validation = this.transactionProcessor.validate(
        transaction,
        this.state
      );
      if (!validation.valid) {
        throw new Error(`Invalid transaction: ${validation.errors.join(", ")}`);
      }

      // Apply transaction
      const newState = this.transactionProcessor.apply(transaction, this.state);

      // Update state
      const prevState = this.state;
      this.state = newState;

      // Add to history
      this.historyManager.push(transaction);

      // Emit after event
      await this.eventEmitter.emit("transaction:after", {
        transaction,
        prevState,
        state: this.state,
      });

      // Emit state change
      await this.eventEmitter.emit("state:change", {
        prevState,
        state: this.state,
        transaction,
      });
    } finally {
      this.isProcessingTransaction = false;
    }
  }
}
```

**EditorState Type Definition:**

```typescript
export interface EditorState {
  readonly document: Document;
  readonly selection: Selection | null;
  readonly metadata: {
    readonly version: string;
    readonly lastModified: number;
    readonly transactionCount: number;
  };
}
```

#### Day 3-4: Transaction Processor Implementation

**File: `packages/core/src/transaction/TransactionProcessor.ts`**

```typescript
export class TransactionProcessor {
  private operationHandlers: Map<OperationType, OperationHandler>;

  constructor(private eventEmitter: EventEmitter) {
    this.operationHandlers = new Map([
      ["insert", new InsertOperationHandler()],
      ["remove", new RemoveOperationHandler()],
      ["update", new UpdateOperationHandler()],
      ["move", new MoveOperationHandler()],
    ]);
  }

  public validate(
    transaction: Transaction,
    state: EditorState
  ): ValidationResult {
    const errors: string[] = [];

    for (const operation of transaction.operations) {
      const handler = this.operationHandlers.get(operation.type);
      if (!handler) {
        errors.push(`Unknown operation type: ${operation.type}`);
        continue;
      }

      const validation = handler.validate(operation, state);
      if (!validation.valid) {
        errors.push(...validation.errors);
      }
    }

    return {
      valid: errors.length === 0,
      errors,
    };
  }

  public apply(transaction: Transaction, state: EditorState): EditorState {
    let newDocument = state.document;

    for (const operation of transaction.operations) {
      const handler = this.operationHandlers.get(operation.type);
      if (!handler) {
        throw new Error(`No handler for operation type: ${operation.type}`);
      }

      newDocument = handler.apply(operation, newDocument);
    }

    return {
      ...state,
      document: newDocument,
      metadata: {
        ...state.metadata,
        lastModified: Date.now(),
        transactionCount: state.metadata.transactionCount + 1,
      },
    };
  }

  public invert(transaction: Transaction, state: EditorState): Transaction {
    const invertedOperations: Operation[] = [];

    // Process operations in reverse order
    for (let i = transaction.operations.length - 1; i >= 0; i--) {
      const operation = transaction.operations[i];
      const handler = this.operationHandlers.get(operation.type);

      if (!handler) {
        throw new Error(`No handler for operation type: ${operation.type}`);
      }

      const inverted = handler.invert(operation, state);
      invertedOperations.push(inverted);
    }

    return {
      id: generateId(),
      operations: invertedOperations,
      timestamp: Date.now(),
      meta: {
        ...transaction.meta,
        invertedFrom: transaction.id,
      },
    };
  }
}
```

#### Day 5: Operation Handlers

**File: `packages/core/src/transaction/operations/InsertOperationHandler.ts`**

```typescript
export class InsertOperationHandler implements OperationHandler {
  public validate(
    operation: InsertOperation,
    state: EditorState
  ): ValidationResult {
    const errors: string[] = [];

    // Validate parent exists if specified
    if (operation.parentId) {
      const parent = state.document.blocks.find(
        (b) => b.id === operation.parentId
      );
      if (!parent) {
        errors.push(`Parent block ${operation.parentId} not found`);
      }
    }

    // Validate position
    const siblings = operation.parentId
      ? state.document.blocks.filter((b) => b.parentId === operation.parentId)
      : state.document.blocks.filter((b) => !b.parentId);

    if (operation.position < 0 || operation.position > siblings.length) {
      errors.push(`Invalid position ${operation.position}`);
    }

    // Validate block structure
    if (!operation.block.id || !operation.block.type) {
      errors.push("Block must have id and type");
    }

    return { valid: errors.length === 0, errors };
  }

  public apply(operation: InsertOperation, document: Document): Document {
    const newBlocks = [...document.blocks];
    const block = {
      ...operation.block,
      parentId: operation.parentId || null,
      index: operation.position,
    };

    // Update indices of following siblings
    newBlocks.forEach((b) => {
      if (b.parentId === operation.parentId && b.index >= operation.position) {
        b.index++;
      }
    });

    // Insert the block
    newBlocks.push(block);

    return new DocumentModel(
      document.id,
      newBlocks,
      document.meta,
      document.version
    );
  }

  public invert(operation: InsertOperation, state: EditorState): Operation {
    return {
      type: "remove",
      blockId: operation.block.id,
      // Store the block for potential redo
      removedBlock: operation.block,
    };
  }
}
```

**Similar implementations for RemoveOperationHandler, UpdateOperationHandler, MoveOperationHandler**

### Week 3 (continued): Event System & Command Registry

#### Day 6-7: Type-Safe Event Emitter

**File: `packages/core/src/events/EventEmitter.ts`**

```typescript
export interface EventMap {
  "state:change": StateChangeEvent;
  "transaction:before": TransactionBeforeEvent;
  "transaction:after": TransactionAfterEvent;
  "document:change": DocumentChangeEvent;
  "selection:change": SelectionChangeEvent;
  "command:execute": CommandExecuteEvent;
  "block:insert": BlockInsertEvent;
  "block:remove": BlockRemoveEvent;
  "block:update": BlockUpdateEvent;
  "history:undo": HistoryUndoEvent;
  "history:redo": HistoryRedoEvent;
}

type EventListener<T = any> = (
  event: T
) => void | boolean | Promise<void | boolean>;

export class EventEmitter {
  private listeners: Map<keyof EventMap, Set<EventListener>>;
  private wildcardListeners: Set<EventListener>;
  private debugMode: boolean = false;

  constructor() {
    this.listeners = new Map();
    this.wildcardListeners = new Set();
  }

  public on<K extends keyof EventMap>(
    event: K,
    listener: EventListener<EventMap[K]>
  ): () => void {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, new Set());
    }

    const eventListeners = this.listeners.get(event)!;
    eventListeners.add(listener);

    // Return cleanup function
    return () => {
      eventListeners.delete(listener);
      if (eventListeners.size === 0) {
        this.listeners.delete(event);
      }
    };
  }

  public once<K extends keyof EventMap>(
    event: K,
    listener: EventListener<EventMap[K]>
  ): () => void {
    const wrappedListener = (data: EventMap[K]) => {
      cleanup();
      return listener(data);
    };

    const cleanup = this.on(event, wrappedListener);
    return cleanup;
  }

  public async emit<K extends keyof EventMap>(
    event: K,
    data: EventMap[K]
  ): Promise<boolean> {
    // Debug logging
    if (this.debugMode) {
      console.log(`[Event] ${event}`, data);
    }

    // Notify wildcard listeners
    for (const listener of this.wildcardListeners) {
      await listener({ event, data });
    }

    // Get event-specific listeners
    const eventListeners = this.listeners.get(event);
    if (!eventListeners || eventListeners.size === 0) {
      return true;
    }

    // Execute listeners
    for (const listener of eventListeners) {
      const result = await listener(data);

      // If any listener returns false, stop propagation
      if (result === false) {
        return false;
      }
    }

    return true;
  }

  public onAny(listener: EventListener): () => void {
    this.wildcardListeners.add(listener);
    return () => this.wildcardListeners.delete(listener);
  }

  public removeAllListeners(event?: keyof EventMap): void {
    if (event) {
      this.listeners.delete(event);
    } else {
      this.listeners.clear();
      this.wildcardListeners.clear();
    }
  }

  public setDebugMode(enabled: boolean): void {
    this.debugMode = enabled;
  }
}
```

### Week 4: History Management & Commands

#### Day 8-9: History Manager with Undo/Redo

**File: `packages/core/src/history/HistoryManager.ts`**

```typescript
export interface HistoryConfig {
  maxSize?: number;
  groupingDelay?: number;
  collapseAdjacentTextChanges?: boolean;
}

interface HistoryEntry {
  transaction: Transaction;
  timestamp: number;
  groupId?: string;
}

export class HistoryManager {
  private undoStack: HistoryEntry[];
  private redoStack: HistoryEntry[];
  private config: Required<HistoryConfig>;
  private lastGroupTime: number = 0;
  private currentGroupId: string | null = null;

  constructor(config: HistoryConfig = {}) {
    this.undoStack = [];
    this.redoStack = [];
    this.config = {
      maxSize: config.maxSize || 100,
      groupingDelay: config.groupingDelay || 500,
      collapseAdjacentTextChanges: config.collapseAdjacentTextChanges ?? true,
    };
  }

  public push(transaction: Transaction): void {
    const now = Date.now();
    const entry: HistoryEntry = {
      transaction,
      timestamp: now,
    };

    // Determine if this should be grouped with previous transaction
    if (this.shouldGroup(transaction, now)) {
      entry.groupId = this.currentGroupId || generateId();
      this.currentGroupId = entry.groupId;
    } else {
      this.currentGroupId = null;
    }

    // Add to undo stack
    this.undoStack.push(entry);

    // Clear redo stack when new action is performed
    this.redoStack = [];

    // Limit history size
    if (this.undoStack.length > this.config.maxSize) {
      this.undoStack.shift();
    }

    this.lastGroupTime = now;
  }

  public canUndo(): boolean {
    return this.undoStack.length > 0;
  }

  public canRedo(): boolean {
    return this.redoStack.length > 0;
  }

  public undo(): Transaction | null {
    if (!this.canUndo()) {
      return null;
    }

    // Get all entries in the same group
    const entries = this.popGroup(this.undoStack);

    // Combine transactions if grouped
    const combinedTransaction = this.combineTransactions(
      entries.map((e) => e.transaction)
    );

    // Move to redo stack
    this.redoStack.push(...entries);

    return combinedTransaction;
  }

  public redo(): Transaction | null {
    if (!this.canRedo()) {
      return null;
    }

    // Get all entries in the same group
    const entries = this.popGroup(this.redoStack);

    // Combine transactions if grouped
    const combinedTransaction = this.combineTransactions(
      entries.map((e) => e.transaction)
    );

    // Move to undo stack
    this.undoStack.push(...entries);

    return combinedTransaction;
  }

  private shouldGroup(transaction: Transaction, now: number): boolean {
    // Don't group if too much time has passed
    if (now - this.lastGroupTime > this.config.groupingDelay) {
      return false;
    }

    // Check if transaction types are groupable
    const isTextChange = transaction.operations.every(
      (op) => op.type === "update" && op.changes?.content !== undefined
    );

    if (!isTextChange) {
      return false;
    }

    // Check if previous transaction was also a text change
    const lastEntry = this.undoStack[this.undoStack.length - 1];
    if (!lastEntry) {
      return false;
    }

    const lastIsTextChange = lastEntry.transaction.operations.every(
      (op) => op.type === "update" && op.changes?.content !== undefined
    );

    return this.config.collapseAdjacentTextChanges && lastIsTextChange;
  }

  private popGroup(stack: HistoryEntry[]): HistoryEntry[] {
    const entries: HistoryEntry[] = [];
    const lastEntry = stack.pop();

    if (!lastEntry) {
      return entries;
    }

    entries.push(lastEntry);

    // If entry has a group ID, get all entries with same group ID
    if (lastEntry.groupId) {
      while (stack.length > 0) {
        const next = stack[stack.length - 1];
        if (next.groupId === lastEntry.groupId) {
          entries.push(stack.pop()!);
        } else {
          break;
        }
      }
    }

    return entries.reverse();
  }

  private combineTransactions(transactions: Transaction[]): Transaction {
    if (transactions.length === 1) {
      return transactions[0];
    }

    return {
      id: generateId(),
      operations: transactions.flatMap((t) => t.operations),
      timestamp: Date.now(),
      meta: {
        combined: true,
        sourceTransactions: transactions.map((t) => t.id),
      },
    };
  }

  public clear(): void {
    this.undoStack = [];
    this.redoStack = [];
    this.currentGroupId = null;
    this.lastGroupTime = 0;
  }

  public getStats(): HistoryStats {
    return {
      undoStackSize: this.undoStack.length,
      redoStackSize: this.redoStack.length,
      totalOperations: this.undoStack.reduce(
        (sum, entry) => sum + entry.transaction.operations.length,
        0
      ),
    };
  }
}
```

#### Day 10-11: Command Registry

**File: `packages/core/src/commands/CommandRegistry.ts`**

```typescript
export type CommandHandler = (
  editor: EditorController,
  ...args: any[]
) => boolean | Promise<boolean>;

export interface CommandDefinition {
  name: string;
  handler: CommandHandler;
  description?: string;
  keybinding?: string;
  when?: (editor: EditorController) => boolean;
}

export class CommandRegistry {
  private commands: Map<string, CommandDefinition>;
  private keybindings: Map<string, string>; // key -> command name

  constructor() {
    this.commands = new Map();
    this.keybindings = new Map();
  }

  public register(command: CommandDefinition): void {
    if (this.commands.has(command.name)) {
      console.warn(`Command ${command.name} is being overwritten`);
    }

    this.commands.set(command.name, command);

    // Register keybinding if provided
    if (command.keybinding) {
      this.registerKeybinding(command.keybinding, command.name);
    }
  }

  public unregister(name: string): boolean {
    const command = this.commands.get(name);
    if (!command) {
      return false;
    }

    // Remove keybinding
    if (command.keybinding) {
      this.keybindings.delete(command.keybinding);
    }

    return this.commands.delete(name);
  }

  public execute(
    name: string,
    editor: EditorController,
    ...args: any[]
  ): boolean | Promise<boolean> {
    const command = this.commands.get(name);
    if (!command) {
      console.warn(`Command ${name} not found`);
      return false;
    }

    // Check if command is available
    if (command.when && !command.when(editor)) {
      return false;
    }

    try {
      return command.handler(editor, ...args);
    } catch (error) {
      console.error(`Error executing command ${name}:`, error);
      return false;
    }
  }

  public getCommandByKeybinding(keybinding: string): CommandDefinition | null {
    const commandName = this.keybindings.get(
      this.normalizeKeybinding(keybinding)
    );
    if (!commandName) {
      return null;
    }

    return this.commands.get(commandName) || null;
  }

  public getAllCommands(): CommandDefinition[] {
    return Array.from(this.commands.values());
  }

  public hasCommand(name: string): boolean {
    return this.commands.has(name);
  }

  private registerKeybinding(keybinding: string, commandName: string): void {
    const normalized = this.normalizeKeybinding(keybinding);

    if (this.keybindings.has(normalized)) {
      console.warn(`Keybinding ${keybinding} is being overwritten`);
    }

    this.keybindings.set(normalized, commandName);
  }

  private normalizeKeybinding(keybinding: string): string {
    // Normalize keybinding format (e.g., "Ctrl+Z" -> "ctrl+z")
    return keybinding
      .toLowerCase()
      .split("+")
      .map((part) => part.trim())
      .sort()
      .join("+");
  }
}
```

#### Day 12: Built-in Commands

**File: `packages/core/src/commands/builtInCommands.ts`**

```typescript
export const builtInCommands: CommandDefinition[] = [
  {
    name: "undo",
    handler: (editor) => {
      const transaction = editor.getHistoryManager().undo();
      if (transaction) {
        // Invert the transaction and apply it
        const inverted = editor
          .getTransactionProcessor()
          .invert(transaction, editor.getState());
        editor.dispatch(inverted);
        return true;
      }
      return false;
    },
    description: "Undo the last action",
    keybinding: "Ctrl+Z",
    when: (editor) => editor.getHistoryManager().canUndo(),
  },

  {
    name: "redo",
    handler: (editor) => {
      const transaction = editor.getHistoryManager().redo();
      if (transaction) {
        editor.dispatch(transaction);
        return true;
      }
      return false;
    },
    description: "Redo the last undone action",
    keybinding: "Ctrl+Shift+Z",
    when: (editor) => editor.getHistoryManager().canRedo(),
  },

  {
    name: "insertBlock",
    handler: (
      editor,
      blockType: string,
      attributes = {},
      position?: Position
    ) => {
      const block = createBlock(blockType, attributes);
      const operation: InsertOperation = {
        type: "insert",
        block,
        position: position || editor.getSelection()?.end || 0,
        parentId: position?.parentId,
      };

      const transaction = createTransaction([operation]);
      editor.dispatch(transaction);
      return true;
    },
    description: "Insert a new block",
  },

  {
    name: "removeBlock",
    handler: (editor, blockId: string) => {
      const block = editor.getDocument().getBlock(blockId);
      if (!block) {
        return false;
      }

      const operation: RemoveOperation = {
        type: "remove",
        blockId,
      };

      const transaction = createTransaction([operation]);
      editor.dispatch(transaction);
      return true;
    },
    description: "Remove a block",
  },

  {
    name: "updateBlock",
    handler: (editor, blockId: string, updates: Partial<BlockInstance>) => {
      const block = editor.getDocument().getBlock(blockId);
      if (!block) {
        return false;
      }

      const operation: UpdateOperation = {
        type: "update",
        blockId,
        changes: updates,
      };

      const transaction = createTransaction([operation]);
      editor.dispatch(transaction);
      return true;
    },
    description: "Update a block",
  },

  {
    name: "moveBlock",
    handler: (editor, blockId: string, targetPosition: Position) => {
      const block = editor.getDocument().getBlock(blockId);
      if (!block) {
        return false;
      }

      const operation: MoveOperation = {
        type: "move",
        blockId,
        targetPosition,
      };

      const transaction = createTransaction([operation]);
      editor.dispatch(transaction);
      return true;
    },
    description: "Move a block to a new position",
  },

  {
    name: "selectAll",
    handler: (editor) => {
      const blocks = editor.getDocument().getAllBlocks();
      if (blocks.length === 0) {
        return false;
      }

      editor.setSelection({
        start: { blockId: blocks[0].id, offset: 0 },
        end: { blockId: blocks[blocks.length - 1].id, offset: -1 },
      });
      return true;
    },
    description: "Select all content",
    keybinding: "Ctrl+A",
  },
];
```

### Week 4 (continued): Integration & Polish

#### Day 13-14: Integration Testing & Bug Fixes

**File: `packages/core/src/editor/__tests__/integration.test.ts`**

```typescript
import { describe, it, expect, beforeEach } from "vitest";
import { EditorController } from "../EditorController";
import { createBlock, createTransaction } from "../../utils/index";

describe("EditorController Integration", () => {
  let editor: EditorController;

  beforeEach(() => {
    editor = new EditorController({
      initial: {
        document: {
          id: "test-doc",
          blocks: [createBlock("paragraph", { content: "Hello World" })],
        },
      },
    });
  });

  describe("Transaction Processing", () => {
    it("should apply insert operations", async () => {
      const block = createBlock("heading", { level: 1, content: "Title" });
      const transaction = createTransaction([
        {
          type: "insert",
          block,
          position: 0,
        },
      ]);

      const unsubscribe = editor.subscribe((event) => {
        expect(event.state.document.blocks).toHaveLength(2);
        expect(event.state.document.blocks[0].type).toBe("heading");
      });

      editor.dispatch(transaction);
      unsubscribe();
    });

    it("should handle undo/redo correctly", async () => {
      const initialState = editor.getState();

      // Insert a block
      editor.executeCommand("insertBlock", "paragraph", { content: "New" });
      expect(editor.getDocument().blocks).toHaveLength(2);

      // Undo
      editor.executeCommand("undo");
      expect(editor.getDocument().blocks).toHaveLength(1);
      expect(editor.getState()).toEqual(initialState);

      // Redo
      editor.executeCommand("redo");
      expect(editor.getDocument().blocks).toHaveLength(2);
    });

    it("should group rapid text changes", async () => {
      const blockId = editor.getDocument().blocks[0].id;

      // Simulate rapid typing
      for (let i = 0; i < 5; i++) {
        editor.executeCommand("updateBlock", blockId, {
          attributes: { content: `Hello${i}` },
        });
        await new Promise((resolve) => setTimeout(resolve, 50));
      }

      // Should be grouped into single undo
      editor.executeCommand("undo");
      expect(editor.getDocument().blocks[0].attributes.content).toBe(
        "Hello World"
      );
    });
  });

  describe("Event System", () => {
    it("should emit events in correct order", async () => {
      const events: string[] = [];

      editor.on("transaction:before", () => {
        events.push("before");
        return true;
      });

      editor.on("transaction:after", () => {
        events.push("after");
      });

      editor.on("state:change", () => {
        events.push("change");
      });

      editor.executeCommand("insertBlock", "paragraph");

      expect(events).toEqual(["before", "after", "change"]);
    });

    it("should allow canceling transactions", async () => {
      editor.on("transaction:before", ({ transaction }) => {
        if (transaction.operations[0].type === "remove") {
          return false; // Cancel remove operations
        }
        return true;
      });

      const blockId = editor.getDocument().blocks[0].id;
      const result = editor.executeCommand("removeBlock", blockId);

      expect(result).toBe(false);
      expect(editor.getDocument().blocks).toHaveLength(1);
    });
  });

  describe("Plugin System", () => {
    it("should initialize plugins", () => {
      const plugin = {
        name: "test-plugin",
        version: "1.0.0",
        initialize: vi.fn((editor) => {
          editor.registerCommand({
            name: "test-command",
            handler: () => true,
          });
        }),
      };

      const editorWithPlugin = new EditorController({
        plugins: [plugin],
      });

      expect(plugin.initialize).toHaveBeenCalled();
      expect(editorWithPlugin.hasCommand("test-command")).toBe(true);
    });
  });
});
```

## Testing Strategy

### Unit Tests (Per Component)

**Transaction Operations:**

- Test each operation handler (insert, remove, update, move)
- Test validation logic for invalid operations
- Test operation inversion for undo support
- Edge cases: invalid IDs, out-of-bounds positions

**History Manager:**

- Test undo/redo stack management
- Test transaction grouping logic
- Test history size limits
- Test clearing history

**Event Emitter:**

- Test event registration and emission
- Test wildcard listeners
- Test event cancellation
- Test cleanup functions

**Command Registry:**

- Test command registration
- Test keybinding normalization
- Test command execution
- Test conditional commands (when)

### Integration Tests

**End-to-end workflows:**

- Create document → Add blocks → Undo → Redo
- Type rapidly → Undo (grouped) → Continue typing
- Complex nesting operations with proper parent/child updates
- Plugin initialization and lifecycle

**Performance tests:**

- Dispatch 1000 transactions rapidly
- Undo/redo with deep history (100+ entries)
- Event emission with many listeners (100+)
- Large document operations (1000+ blocks)

## File Structure

```
packages/core/src/
├── editor/
│   ├── EditorController.ts
│   ├── EditorController.test.ts
│   └── index.ts
├── transaction/
│   ├── TransactionProcessor.ts
│   ├── TransactionProcessor.test.ts
│   ├── operations/
│   │   ├── InsertOperationHandler.ts
│   │   ├── RemoveOperationHandler.ts
│   │   ├── UpdateOperationHandler.ts
│   │   ├── MoveOperationHandler.ts
│   │   └── index.ts
│   └── index.ts
├── events/
│   ├── EventEmitter.ts
│   ├── EventEmitter.test.ts
│   └── index.ts
├── history/
│   ├── HistoryManager.ts
│   ├── HistoryManager.test.ts
│   └── index.ts
├── commands/
│   ├── CommandRegistry.ts
│   ├── CommandRegistry.test.ts
│   ├── builtInCommands.ts
│   └── index.ts
└── index.ts (updated exports)
```

## API Design Patterns

### Fluent Builder Pattern for Transactions

```typescript
// Future enhancement (Phase 2.5)
const transaction = editor
  .createTransaction()
  .insertBlock("paragraph", { content: "Hello" })
  .updateBlock("block-1", { align: "center" })
  .moveBlock("block-2", { after: "block-3" })
  .commit();
```

### Plugin Hooks Pattern

```typescript
interface EditorHooks {
  beforeTransactionApply?: (transaction: Transaction) => Transaction | false;
  afterTransactionApply?: (
    transaction: Transaction,
    state: EditorState
  ) => void;
  beforeBlockInsert?: (block: BlockInstance) => BlockInstance | false;
  afterBlockInsert?: (block: BlockInstance) => void;
  // ... more hooks
}
```

### Middleware Pattern for Operations

```typescript
class TransactionMiddleware {
  private middlewares: Array<(tx: Transaction, next: () => void) => void> = [];

  use(middleware: Middleware): void {
    this.middlewares.push(middleware);
  }

  execute(transaction: Transaction): void {
    let index = 0;
    const next = () => {
      if (index < this.middlewares.length) {
        this.middlewares[index++](transaction, next);
      }
    };
    next();
  }
}
```

## Performance Optimizations

### Transaction Batching

```typescript
class BatchedDispatcher {
  private pendingTransactions: Transaction[] = [];
  private batchTimeout: number | null = null;

  dispatch(transaction: Transaction): void {
    this.pendingTransactions.push(transaction);

    if (!this.batchTimeout) {
      this.batchTimeout = setTimeout(() => {
        this.flush();
      }, 16); // Next frame
    }
  }

  private flush(): void {
    const combined = this.combineTransactions(this.pendingTransactions);
    this.editor.dispatch(combined);
    this.pendingTransactions = [];
    this.batchTimeout = null;
  }
}
```

### Memory Management

```typescript
class HistoryManager {
  // Implement weak references for old transactions
  private weakCache = new WeakMap<Transaction, InvertedTransaction>();

  // Periodic cleanup
  private scheduleCleanup(): void {
    setInterval(() => {
      if (this.undoStack.length > this.config.maxSize * 0.8) {
        this.trimOldestEntries();
      }
    }, 60000); // Every minute
  }
}
```

## Error Handling Strategy

### Custom Error Classes

```typescript
export class EditorError extends Error {
  constructor(
    message: string,
    public code: string,
    public context?: any
  ) {
    super(message);
    this.name = "EditorError";
  }
}

export class TransactionError extends EditorError {
  constructor(
    message: string,
    public transaction: Transaction
  ) {
    super(message, "TRANSACTION_ERROR", { transaction });
  }
}

export class OperationError extends EditorError {
  constructor(
    message: string,
    public operation: Operation
  ) {
    super(message, "OPERATION_ERROR", { operation });
  }
}
```

### Recovery Mechanisms

```typescript
class EditorController {
  private handleTransactionError(error: Error, transaction: Transaction): void {
    // Log error
    console.error("Transaction failed:", error);

    // Emit error event
    this.eventEmitter.emit("error", {
      type: "transaction",
      error,
      transaction,
    });

    // Attempt recovery
    if (this.config.autoRecover) {
      this.attemptRecovery();
    }
  }

  private attemptRecovery(): void {
    // Reset to last known good state
    const checkpoint = this.getLastCheckpoint();
    if (checkpoint) {
      this.restoreFromCheckpoint(checkpoint);
    }
  }
}
```

## Migration Path from Phase 1

### Update Existing Imports

```typescript
// Before (Phase 1)
import { Document, Block } from "@editor/core";

// After (Phase 2)
import { EditorController, createTransaction, createBlock } from "@editor/core";
```

### Wrap Document in EditorController

```typescript
// Phase 1 usage
const doc = new DocumentModel()
const block = new Block(...)
doc.addBlock(block)

// Phase 2 usage
const editor = new EditorController()
editor.executeCommand('insertBlock', 'paragraph', { content: 'Hello' })
```

## Success Metrics

### Functional Requirements

- [ ] EditorController manages all state changes
- [ ] All operations (insert, remove, update, move) work correctly
- [ ] Undo/redo with transaction grouping
- [ ] Type-safe event system with cancellation
- [ ] Command registry with keybindings
- [ ] Plugin initialization and lifecycle

### Performance Requirements

- [ ] <10ms for single transaction application
- [ ] <50ms for undo/redo operations
- [ ] <100ms for 100 grouped transactions
- [ ] Memory usage <50MB for 1000-block document
- [ ] No memory leaks after 1000 undo/redo cycles

### Quality Requirements

- [ ] 90%+ test coverage
- [ ] All public APIs have JSDoc comments
- [ ] No TypeScript errors with strict mode
- [ ] Clean build with zero warnings
- [ ] Comprehensive error handling

## Next Steps (Phase 3 Preview)

With Phase 2's transaction system complete, Phase 3 can build:

1. **Block Registry** - Schema validation, block types
2. **Built-in Blocks** - Paragraph, heading, list, image
3. **Block Validation** - Schema enforcement, nesting rules
4. **Block Serialization** - Version migration support

The EditorController will be extended with:

```typescript
editor.blocks.register(blockDefinition);
editor.blocks.validate(block);
editor.blocks.serialize(block);
```

## Conclusion

Phase 2 delivers the critical state management infrastructure that transforms the static document model from Phase 1 into a fully functional editing system. The transaction-based approach with comprehensive undo/redo, type-safe events, and extensible commands provides a solid foundation for all future phases.

The implementation prioritizes correctness and extensibility over optimization, with clear patterns for performance improvements when needed. The testing strategy ensures reliability across all components while maintaining the flexibility for framework-specific adaptations in later phases.
