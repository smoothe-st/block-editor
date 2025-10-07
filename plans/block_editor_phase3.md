# Phase 3 Implementation Plan: Block Registry & Selection System

## Executive Summary

Phase 3 will establish the block registration system, implement selection management, and resolve critical issues from Phase 2. This phase bridges the gap between the transaction system (Phase 2) and the rendering layer (Phase 4), creating the infrastructure needed for actual content editing.

### Phase 3 Objectives

1. **Fix Re-entrancy Issue** - Resolve the transaction processing deadlock preventing undo/redo
2. **Build Block Registry** - Schema-driven block type system with validation
3. **Implement Selection System** - Range-based selection with proper mapping through transactions
4. **Create Rendering Foundation** - View model and block component interfaces
5. **Add Input Pipeline** - Convert DOM events to transactions

### Timeline: 2 Weeks

- **Week 1**: Re-entrancy fix, Block Registry, Built-in blocks
- **Week 2**: Selection system, Input handling, View integration prep

## Part 1: Fix Re-entrancy Issue (Day 1)

### Problem Analysis

The current implementation blocks nested `dispatch()` calls, which breaks undo/redo commands since they need to dispatch transactions while processing a command. This is a fundamental architectural issue that must be resolved before proceeding.

### Solution: Transaction Queue

Implement a transaction queue that processes transactions sequentially rather than blocking re-entrant calls.

#### Implementation: `packages/core/src/editor/TransactionQueue.ts`

```typescript
export interface QueuedTransaction {
  readonly transaction: Transaction;
  readonly resolve: (result: boolean) => void;
  readonly reject: (error: Error) => void;
  readonly timestamp: number;
  readonly source?: "user" | "history" | "collaboration" | "api";
}

export class TransactionQueue {
  private queue: QueuedTransaction[] = [];
  private processing = false;
  private processor: (transaction: Transaction) => Promise<boolean>;

  constructor(processor: (transaction: Transaction) => Promise<boolean>) {
    this.processor = processor;
  }

  async enqueue(transaction: Transaction, source?: string): Promise<boolean> {
    return new Promise((resolve, reject) => {
      this.queue.push({
        transaction,
        resolve,
        reject,
        timestamp: Date.now(),
        source: source as any,
      });

      if (!this.processing) {
        this.processQueue();
      }
    });
  }

  private async processQueue(): Promise<void> {
    if (this.processing || this.queue.length === 0) return;

    this.processing = true;

    while (this.queue.length > 0) {
      const item = this.queue.shift()!;

      try {
        const result = await this.processor(item.transaction);
        item.resolve(result);
      } catch (error) {
        item.reject(error as Error);
      }
    }

    this.processing = false;
  }

  clear(): void {
    this.queue.forEach((item) => {
      item.reject(new Error("Queue cleared"));
    });
    this.queue = [];
  }

  get size(): number {
    return this.queue.length;
  }

  get isProcessing(): boolean {
    return this.processing;
  }
}
```

#### Update EditorController

```typescript
export class EditorController {
  private transactionQueue: TransactionQueue;

  constructor(config: EditorConfig) {
    // ... existing initialization ...

    this.transactionQueue = new TransactionQueue(
      this.processTransaction.bind(this)
    );
  }

  async dispatch(transaction: Transaction): Promise<boolean> {
    if (this.destroyed) {
      throw new Error("Cannot dispatch to destroyed editor");
    }

    // Use queue instead of direct processing
    return this.transactionQueue.enqueue(transaction, transaction.meta?.source);
  }

  private async processTransaction(transaction: Transaction): Promise<boolean> {
    // Move existing dispatch logic here
    // Remove re-entrancy check since queue handles it

    const cancelled = await this.eventEmitter.emit("transaction:before", {
      transaction,
      state: this.state,
    });

    if (!cancelled) {
      throw new Error("Transaction cancelled");
    }

    // ... rest of existing transaction processing ...
  }
}
```

## Part 2: Block Registry System (Days 2-4)

### Architecture Overview

The Block Registry manages block type definitions, validation schemas, and serialization logic. It follows Gutenberg's `block.json` pattern but uses TypeScript interfaces for type safety.

### Core Interfaces

#### `packages/core/src/blocks/types.ts`

```typescript
import { z } from "zod";

// Block attribute types matching Gutenberg patterns
export type AttributeSource =
  | "attribute" // From HTML attribute
  | "text" // From element text content
  | "html" // From element innerHTML
  | "query" // From CSS selector query
  | "meta" // From post meta (for CMS integration)
  | "json"; // From JSON in block delimiter

export interface AttributeDefinition {
  type: "string" | "number" | "boolean" | "object" | "array";
  source?: AttributeSource;
  selector?: string; // CSS selector for html/text sources
  attribute?: string; // HTML attribute name
  default?: any;
  required?: boolean;
  enum?: readonly any[];
  meta?: {
    deprecated?: boolean;
    experimental?: boolean;
  };
}

export interface BlockSupports {
  align?: boolean | readonly ("left" | "center" | "right" | "wide" | "full")[];
  anchor?: boolean;
  className?: boolean;
  color?: {
    background?: boolean;
    gradient?: boolean;
    text?: boolean;
  };
  spacing?: {
    margin?: boolean | readonly ("top" | "right" | "bottom" | "left")[];
    padding?: boolean | readonly ("top" | "right" | "bottom" | "left")[];
  };
  typography?: {
    fontSize?: boolean;
    lineHeight?: boolean;
  };
  html?: boolean;
  inserter?: boolean;
  multiple?: boolean;
  reusable?: boolean;
}

export interface BlockTransform<From = any, To = any> {
  type: "block" | "enter" | "files" | "prefix" | "raw" | "shortcode";
  blocks?: string[];
  transform: (attributes: From, innerBlocks?: Block[]) => To | To[];
  isMatch?: (attributes: From) => boolean;
  priority?: number;
}

export interface BlockConfiguration<TAttributes = Record<string, any>> {
  // Identity
  name: string;
  title: string;
  category: "text" | "media" | "design" | "widgets" | "theme" | "embed";
  description?: string;
  keywords?: string[];
  icon?: string | { src: string; background?: string; foreground?: string };

  // Schema
  attributes: Record<keyof TAttributes, AttributeDefinition>;
  supports?: BlockSupports;

  // Behavior
  parent?: string[] | null; // null = cannot be inserted into any parent
  allowedBlocks?: string[]; // Allowed children

  // Content Model
  contentMode?: "rich-text" | "plain-text" | "blocks" | "html" | "none";
  usesContext?: string[]; // Context consumed from ancestors
  providesContext?: Record<string, string>; // Context provided to descendants

  // Transforms
  transforms?: {
    from?: BlockTransform[];
    to?: BlockTransform[];
  };

  // Variations
  variations?: Array<{
    name: string;
    title: string;
    description?: string;
    attributes?: Partial<TAttributes>;
    innerBlocks?: Array<[string, Record<string, any>?]>;
    isDefault?: boolean;
  }>;

  // Validation
  validate?: (
    attributes: TAttributes,
    context: ValidationContext
  ) => ValidationResult;

  // Serialization
  save?: (attributes: TAttributes, innerBlocks: Block[]) => string;
  deprecated?: Array<{
    attributes: Record<string, AttributeDefinition>;
    save: (attributes: any) => string;
    migrate?: (attributes: any) => TAttributes;
  }>;

  // Editor behavior
  edit?: {
    inspector?: boolean;
    toolbar?: boolean;
  };

  example?: {
    attributes?: Partial<TAttributes>;
    innerBlocks?: Block[];
  };
}

export interface ValidationContext {
  block: Block;
  document: Document;
  ancestors: Block[];
  depth: number;
}

export interface ValidationResult {
  valid: boolean;
  errors?: ValidationError[];
  warnings?: ValidationWarning[];
  fixes?: ValidationFix[];
}

export interface ValidationError {
  code: string;
  message: string;
  path?: string;
  severity: "error";
}

export interface ValidationWarning {
  code: string;
  message: string;
  path?: string;
  severity: "warning";
}

export interface ValidationFix {
  description: string;
  apply: () => Record<string, any>;
}
```

### Block Registry Implementation

#### `packages/core/src/blocks/BlockRegistry.ts`

```typescript
import { z } from "zod";
import {
  BlockConfiguration,
  AttributeDefinition,
  ValidationResult,
} from "./types";
import { EventEmitter } from "../events/EventEmitter";

export class BlockRegistry {
  private blocks = new Map<string, BlockConfiguration>();
  private schemas = new Map<string, z.ZodSchema>();
  private categories = new Set<string>([
    "text",
    "media",
    "design",
    "widgets",
    "theme",
    "embed",
  ]);
  private eventEmitter: EventEmitter;

  constructor(eventEmitter: EventEmitter) {
    this.eventEmitter = eventEmitter;
  }

  register<T extends Record<string, any>>(config: BlockConfiguration<T>): void {
    if (this.blocks.has(config.name)) {
      throw new Error(`Block "${config.name}" is already registered`);
    }

    // Validate configuration
    this.validateConfiguration(config);

    // Generate Zod schema from attributes
    const schema = this.generateSchema(config.attributes);

    // Store block and schema
    this.blocks.set(config.name, config);
    this.schemas.set(config.name, schema);

    // Emit registration event
    this.eventEmitter.emit("block:register", {
      name: config.name,
      config,
    });
  }

  unregister(name: string): boolean {
    const existed = this.blocks.delete(name);
    this.schemas.delete(name);

    if (existed) {
      this.eventEmitter.emit("block:unregister", { name });
    }

    return existed;
  }

  get(name: string): BlockConfiguration | undefined {
    return this.blocks.get(name);
  }

  has(name: string): boolean {
    return this.blocks.has(name);
  }

  getAll(): BlockConfiguration[] {
    return Array.from(this.blocks.values());
  }

  getByCategory(category: string): BlockConfiguration[] {
    return this.getAll().filter((block) => block.category === category);
  }

  validate(block: Block): ValidationResult {
    const config = this.blocks.get(block.type);
    if (!config) {
      return {
        valid: false,
        errors: [
          {
            code: "unknown_block_type",
            message: `Unknown block type: ${block.type}`,
            severity: "error",
          },
        ],
      };
    }

    const schema = this.schemas.get(block.type)!;
    const result = schema.safeParse(block.attributes);

    if (!result.success) {
      return {
        valid: false,
        errors: result.error.errors.map((err) => ({
          code: "invalid_attribute",
          message: err.message,
          path: err.path.join("."),
          severity: "error" as const,
        })),
      };
    }

    // Run custom validation if provided
    if (config.validate) {
      const context: ValidationContext = {
        block,
        document: this.getDocument(), // Needs implementation
        ancestors: this.getAncestors(block), // Needs implementation
        depth: this.getDepth(block),
      };

      const customResult = config.validate(block.attributes, context);
      if (!customResult.valid) {
        return customResult;
      }
    }

    // Validate parent/child relationships
    const parentResult = this.validateParentChild(block, config);
    if (!parentResult.valid) {
      return parentResult;
    }

    return { valid: true };
  }

  private generateSchema(
    attributes: Record<string, AttributeDefinition>
  ): z.ZodSchema {
    const shape: Record<string, z.ZodTypeAny> = {};

    for (const [key, attr] of Object.entries(attributes)) {
      let fieldSchema: z.ZodTypeAny;

      switch (attr.type) {
        case "string":
          fieldSchema = z.string();
          if (attr.enum) {
            fieldSchema = z.enum(attr.enum as [string, ...string[]]);
          }
          break;
        case "number":
          fieldSchema = z.number();
          break;
        case "boolean":
          fieldSchema = z.boolean();
          break;
        case "object":
          fieldSchema = z.record(z.any());
          break;
        case "array":
          fieldSchema = z.array(z.any());
          break;
        default:
          fieldSchema = z.any();
      }

      if (attr.default !== undefined) {
        fieldSchema = fieldSchema.default(attr.default);
      }

      if (!attr.required) {
        fieldSchema = fieldSchema.optional();
      }

      shape[key] = fieldSchema;
    }

    return z.object(shape);
  }

  private validateConfiguration(config: BlockConfiguration): void {
    if (
      !config.name ||
      !/^[a-z][a-z0-9-]*\/[a-z][a-z0-9-]*$/.test(config.name)
    ) {
      throw new Error(
        `Invalid block name "${config.name}". Must be "namespace/block-name" format`
      );
    }

    if (!config.title) {
      throw new Error("Block must have a title");
    }

    if (!this.categories.has(config.category)) {
      throw new Error(`Invalid category "${config.category}"`);
    }

    // Validate attribute definitions
    for (const [key, attr] of Object.entries(config.attributes)) {
      if (
        !["string", "number", "boolean", "object", "array"].includes(attr.type)
      ) {
        throw new Error(`Invalid attribute type "${attr.type}" for "${key}"`);
      }
    }
  }

  private validateParentChild(
    block: Block,
    config: BlockConfiguration
  ): ValidationResult {
    // Implementation for parent/child validation
    // Check if block can be child of its parent
    // Check if block's children are allowed

    return { valid: true };
  }

  registerCategory(
    name: string,
    config?: { icon?: string; title?: string }
  ): void {
    this.categories.add(name);
    this.eventEmitter.emit("block:category:register", { name, config });
  }

  getCategories(): string[] {
    return Array.from(this.categories);
  }

  // Serialization support
  serialize(block: Block): string {
    const config = this.blocks.get(block.type);
    if (!config) {
      throw new Error(`Cannot serialize unknown block type: ${block.type}`);
    }

    if (config.save) {
      return config.save(block.attributes, block.children);
    }

    // Default HTML comment serialization (Gutenberg format)
    const attrs = JSON.stringify(block.attributes);
    const content = block.innerHTML || "";

    if (block.children.length > 0) {
      const childrenHtml = block.children
        .map((child) => this.serialize(child))
        .join("\n");
      return `<!-- wp:${block.type} ${attrs} -->\n${content}\n${childrenHtml}\n<!-- /wp:${block.type} -->`;
    }

    return `<!-- wp:${block.type} ${attrs} -->\n${content}\n<!-- /wp:${block.type} -->`;
  }

  // Transform support
  findTransforms(from: string, to: string): BlockTransform[] {
    const fromBlock = this.blocks.get(from);
    const toBlock = this.blocks.get(to);

    if (!fromBlock || !toBlock) return [];

    const transforms: BlockTransform[] = [];

    // Check "to" transforms on source block
    if (fromBlock.transforms?.to) {
      const applicable = fromBlock.transforms.to.filter(
        (t) => t.blocks?.includes(to) ?? true
      );
      transforms.push(...applicable);
    }

    // Check "from" transforms on target block
    if (toBlock.transforms?.from) {
      const applicable = toBlock.transforms.from.filter(
        (t) => t.blocks?.includes(from) ?? true
      );
      transforms.push(...applicable);
    }

    // Sort by priority
    return transforms.sort((a, b) => (b.priority ?? 0) - (a.priority ?? 0));
  }

  applyTransform(block: Block, transform: BlockTransform): Block | Block[] {
    if (transform.isMatch && !transform.isMatch(block.attributes)) {
      throw new Error("Transform does not match block");
    }

    const result = transform.transform(block.attributes, block.children);

    // Ensure result is valid block(s)
    const blocks = Array.isArray(result) ? result : [result];
    blocks.forEach((b) => {
      const validation = this.validate(b);
      if (!validation.valid) {
        throw new Error(
          `Transform produced invalid block: ${validation.errors?.[0]?.message}`
        );
      }
    });

    return result;
  }
}
```

### Built-in Block Types

#### `packages/core/src/blocks/definitions/paragraph.ts`

```typescript
import { BlockConfiguration } from "../types";

export const paragraphBlock: BlockConfiguration<{
  content: string;
  align?: "left" | "center" | "right" | "justify";
  dropCap?: boolean;
  placeholder?: string;
}> = {
  name: "core/paragraph",
  title: "Paragraph",
  category: "text",
  description: "Start with the basic building block of all narrative.",
  keywords: ["text", "paragraph"],
  icon: "editor-paragraph",

  attributes: {
    content: {
      type: "string",
      source: "html",
      selector: "p",
      default: "",
    },
    align: {
      type: "string",
      enum: ["left", "center", "right", "justify"],
      default: "left",
    },
    dropCap: {
      type: "boolean",
      default: false,
    },
    placeholder: {
      type: "string",
    },
  },

  supports: {
    align: true,
    anchor: true,
    className: true,
    color: {
      background: true,
      gradient: true,
      text: true,
    },
    spacing: {
      margin: true,
      padding: true,
    },
    typography: {
      fontSize: true,
      lineHeight: true,
    },
  },

  contentMode: "rich-text",

  transforms: {
    from: [
      {
        type: "enter",
        blocks: ["core/heading"],
        transform: (attributes) => ({
          ...attributes,
          content: attributes.content,
        }),
      },
      {
        type: "prefix",
        blocks: ["core/heading"],
        prefix: "##",
        transform: (content: string) => ({
          content: content.slice(2).trim(),
        }),
      },
    ],
    to: [
      {
        type: "block",
        blocks: ["core/heading"],
        transform: (attributes) => ({
          level: 2,
          content: attributes.content,
        }),
      },
    ],
  },

  example: {
    attributes: {
      content: "This is a paragraph block. You can write your content here.",
    },
  },

  save: (attributes) => {
    const alignClass =
      attributes.align !== "left" ? ` has-text-align-${attributes.align}` : "";
    const dropCapClass = attributes.dropCap ? " has-drop-cap" : "";
    return `<p class="wp-block-paragraph${alignClass}${dropCapClass}">${attributes.content}</p>`;
  },
};
```

#### `packages/core/src/blocks/definitions/heading.ts`

```typescript
export const headingBlock: BlockConfiguration<{
  content: string;
  level: 1 | 2 | 3 | 4 | 5 | 6;
  align?: "left" | "center" | "right";
  anchor?: string;
}> = {
  name: "core/heading",
  title: "Heading",
  category: "text",
  description: "Introduce new sections and organize content.",
  keywords: ["title", "subtitle", "h1", "h2", "h3", "h4", "h5", "h6"],

  attributes: {
    content: {
      type: "string",
      source: "html",
      selector: "h1,h2,h3,h4,h5,h6",
      default: "",
    },
    level: {
      type: "number",
      enum: [1, 2, 3, 4, 5, 6],
      default: 2,
    },
    align: {
      type: "string",
      enum: ["left", "center", "right"],
    },
    anchor: {
      type: "string",
      source: "attribute",
      attribute: "id",
      selector: "h1,h2,h3,h4,h5,h6",
    },
  },

  supports: {
    align: ["left", "center", "right"],
    anchor: true,
    className: true,
    color: {
      background: true,
      gradient: true,
      text: true,
    },
    spacing: {
      margin: true,
      padding: true,
    },
    typography: {
      fontSize: true,
      lineHeight: true,
    },
  },

  contentMode: "plain-text",

  transforms: {
    from: [
      {
        type: "block",
        blocks: ["core/paragraph"],
        transform: (attributes) => ({
          content: attributes.content,
          level: 2,
        }),
      },
      {
        type: "enter",
        blocks: ["core/paragraph"],
        isMatch: (attributes) => !attributes.content,
        transform: () => ({
          content: "",
          level: 2,
        }),
      },
      ...Array.from({ length: 6 }, (_, i) => ({
        type: "prefix" as const,
        blocks: ["core/paragraph"],
        prefix: "#".repeat(i + 1),
        transform: (content: string) => ({
          content: content.slice(i + 1).trim(),
          level: (i + 1) as any,
        }),
      })),
    ],
  },

  variations: [
    { name: "h1", title: "H1", attributes: { level: 1 } },
    { name: "h2", title: "H2", attributes: { level: 2 }, isDefault: true },
    { name: "h3", title: "H3", attributes: { level: 3 } },
    { name: "h4", title: "H4", attributes: { level: 4 } },
    { name: "h5", title: "H5", attributes: { level: 5 } },
    { name: "h6", title: "H6", attributes: { level: 6 } },
  ],

  save: (attributes) => {
    const Tag = `h${attributes.level}` as any;
    const className = attributes.align
      ? `has-text-align-${attributes.align}`
      : undefined;
    const id = attributes.anchor || undefined;

    return `<${Tag}${id ? ` id="${id}"` : ""}${className ? ` class="${className}"` : ""}>${attributes.content}</${Tag}>`;
  },
};
```

## Part 3: Selection System (Days 5-7)

### Selection Architecture

The selection system manages cursor position and text ranges, mapping selections through document changes to maintain consistency.

#### `packages/core/src/selection/types.ts`

```typescript
export interface Position {
  blockId: string;
  offset: number;
  affinity?: "forward" | "backward"; // For bidirectional text
}

export interface Range {
  anchor: Position; // Where selection started
  focus: Position; // Where selection ended
}

export interface Selection {
  ranges: Range[]; // Support multiple selections
  primary: number; // Index of primary range

  isCollapsed: boolean;
  isBackward: boolean;

  // Computed properties
  startPosition: Position;
  endPosition: Position;
  selectedBlocks: string[];
}

export interface SelectionTransform {
  map(selection: Selection, mapping: PositionMapping): Selection;
  validate(selection: Selection, document: Document): Selection;
  normalize(selection: Selection, document: Document): Selection;
}

export interface PositionMapping {
  map(position: Position, assoc?: number): Position | null;
  invert(): PositionMapping;

  // For collaborative editing
  compose(other: PositionMapping): PositionMapping;
}
```

#### `packages/core/src/selection/Selection.ts`

```typescript
export class SelectionImpl implements Selection {
  readonly ranges: Range[];
  readonly primary: number;

  constructor(ranges: Range[], primary = 0) {
    if (ranges.length === 0) {
      throw new Error("Selection must have at least one range");
    }

    this.ranges = ranges;
    this.primary = Math.min(primary, ranges.length - 1);
  }

  static fromPosition(position: Position): Selection {
    const range = { anchor: position, focus: position };
    return new SelectionImpl([range]);
  }

  static fromRange(anchor: Position, focus: Position): Selection {
    return new SelectionImpl([{ anchor, focus }]);
  }

  get primaryRange(): Range {
    return this.ranges[this.primary];
  }

  get isCollapsed(): boolean {
    return this.ranges.every(
      (range) =>
        range.anchor.blockId === range.focus.blockId &&
        range.anchor.offset === range.focus.offset
    );
  }

  get isBackward(): boolean {
    const range = this.primaryRange;
    if (range.anchor.blockId !== range.focus.blockId) {
      // Need document to determine order
      // For now, return false
      return false;
    }
    return range.anchor.offset > range.focus.offset;
  }

  get startPosition(): Position {
    const range = this.primaryRange;
    if (this.isBackward) {
      return range.focus;
    }
    return range.anchor;
  }

  get endPosition(): Position {
    const range = this.primaryRange;
    if (this.isBackward) {
      return range.anchor;
    }
    return range.focus;
  }

  get selectedBlocks(): string[] {
    // Collect all blocks touched by any range
    const blocks = new Set<string>();
    for (const range of this.ranges) {
      blocks.add(range.anchor.blockId);
      blocks.add(range.focus.blockId);
      // Would need document to find blocks between
    }
    return Array.from(blocks);
  }

  extend(position: Position): Selection {
    const newRange = {
      anchor: this.primaryRange.anchor,
      focus: position,
    };

    const ranges = [...this.ranges];
    ranges[this.primary] = newRange;

    return new SelectionImpl(ranges, this.primary);
  }

  collapse(toAnchor = false): Selection {
    const position = toAnchor
      ? this.primaryRange.anchor
      : this.primaryRange.focus;

    return SelectionImpl.fromPosition(position);
  }

  contains(position: Position): boolean {
    return this.ranges.some((range) => {
      // Simplified - needs document for proper check
      if (
        range.anchor.blockId !== position.blockId &&
        range.focus.blockId !== position.blockId
      ) {
        return false;
      }

      const minOffset = Math.min(range.anchor.offset, range.focus.offset);
      const maxOffset = Math.max(range.anchor.offset, range.focus.offset);

      return position.offset >= minOffset && position.offset <= maxOffset;
    });
  }

  addRange(range: Range): Selection {
    return new SelectionImpl([...this.ranges, range], this.ranges.length);
  }

  removeRange(index: number): Selection {
    if (this.ranges.length === 1) {
      throw new Error("Cannot remove last range");
    }

    const ranges = this.ranges.filter((_, i) => i !== index);
    const primary = this.primary >= index ? this.primary - 1 : this.primary;

    return new SelectionImpl(ranges, Math.max(0, primary));
  }

  equals(other: Selection): boolean {
    if (this.ranges.length !== other.ranges.length) return false;
    if (this.primary !== other.primary) return false;

    return this.ranges.every((range, i) => {
      const otherRange = other.ranges[i];
      return (
        range.anchor.blockId === otherRange.anchor.blockId &&
        range.anchor.offset === otherRange.anchor.offset &&
        range.focus.blockId === otherRange.focus.blockId &&
        range.focus.offset === otherRange.focus.offset
      );
    });
  }

  map(mapping: PositionMapping): Selection | null {
    const mappedRanges: Range[] = [];

    for (const range of this.ranges) {
      const anchor = mapping.map(range.anchor);
      const focus = mapping.map(range.focus);

      if (!anchor || !focus) {
        // Range deleted
        continue;
      }

      mappedRanges.push({ anchor, focus });
    }

    if (mappedRanges.length === 0) {
      return null; // Selection completely deleted
    }

    return new SelectionImpl(
      mappedRanges,
      Math.min(this.primary, mappedRanges.length - 1)
    );
  }

  toJSON(): any {
    return {
      ranges: this.ranges,
      primary: this.primary,
    };
  }

  static fromJSON(json: any): Selection {
    return new SelectionImpl(json.ranges, json.primary);
  }
}
```

### Selection Mapping Through Transactions

#### `packages/core/src/selection/PositionMap.ts`

```typescript
export interface MapEntry {
  oldStart: number;
  oldEnd: number;
  newStart: number;
  newEnd: number;
  blockId: string;
  deleted?: boolean;
}

export class PositionMap implements PositionMapping {
  private entries: MapEntry[] = [];

  addInsertion(blockId: string, offset: number, length: number): void {
    this.entries.push({
      oldStart: offset,
      oldEnd: offset,
      newStart: offset,
      newEnd: offset + length,
      blockId,
      deleted: false,
    });
  }

  addDeletion(blockId: string, offset: number, length: number): void {
    this.entries.push({
      oldStart: offset,
      oldEnd: offset + length,
      newStart: offset,
      newEnd: offset,
      blockId,
      deleted: true,
    });
  }

  addBlockInsertion(afterBlockId: string | null, newBlockId: string): void {
    // Track block insertions for selection mapping
    this.entries.push({
      oldStart: 0,
      oldEnd: 0,
      newStart: 0,
      newEnd: 0,
      blockId: newBlockId,
      deleted: false,
    });
  }

  addBlockDeletion(blockId: string): void {
    this.entries.push({
      oldStart: 0,
      oldEnd: Number.MAX_SAFE_INTEGER,
      newStart: 0,
      newEnd: 0,
      blockId,
      deleted: true,
    });
  }

  map(position: Position, assoc = 0): Position | null {
    let { blockId, offset } = position;

    for (const entry of this.entries) {
      if (entry.blockId !== blockId) continue;

      if (entry.deleted && offset >= entry.oldStart && offset <= entry.oldEnd) {
        // Position was deleted
        return null;
      }

      if (offset < entry.oldStart) {
        // Position before change
        continue;
      } else if (offset >= entry.oldEnd) {
        // Position after change
        offset +=
          entry.newEnd - entry.newStart - (entry.oldEnd - entry.oldStart);
      } else {
        // Position within change
        if (assoc < 0) {
          offset = entry.newStart;
        } else {
          offset = entry.newEnd;
        }
      }
    }

    return { blockId, offset };
  }

  invert(): PositionMapping {
    const inverted = new PositionMap();

    for (const entry of this.entries) {
      inverted.entries.push({
        oldStart: entry.newStart,
        oldEnd: entry.newEnd,
        newStart: entry.oldStart,
        newEnd: entry.oldEnd,
        blockId: entry.blockId,
        deleted: !entry.deleted,
      });
    }

    return inverted;
  }

  compose(other: PositionMapping): PositionMapping {
    // Simplified composition - in practice needs more complex logic
    const composed = new PositionMap();
    composed.entries = [...this.entries, ...(other as PositionMap).entries];
    return composed;
  }
}
```

### Integration with TransactionProcessor

Update operation handlers to build position mappings:

```typescript
// In InsertOperationHandler
apply(operation: InsertOperation, state: EditorState): EditorState {
  // ... existing logic ...

  // Build position map for selection updates
  const positionMap = new PositionMap()
  positionMap.addBlockInsertion(
    operation.position.parentId,
    operation.block.id
  )

  // Map selection through changes
  const newSelection = state.selection?.map(positionMap) || null

  return {
    ...state,
    document: newDoc,
    selection: newSelection
  }
}
```

## Part 4: Input Handling Foundation (Days 8-9)

### Input Pipeline Architecture

Convert DOM events into editor transactions, handling composition, IME, and special keys.

#### `packages/core/src/input/InputHandler.ts`

```typescript
export interface InputEvent {
  type:
    | "beforeinput"
    | "input"
    | "compositionstart"
    | "compositionend"
    | "compositionupdate";
  inputType?: string;
  data?: string | null;
  dataTransfer?: DataTransfer | null;
  getTargetRanges?: () => StaticRange[];
  isComposing?: boolean;
}

export interface KeyboardEvent {
  key: string;
  code: string;
  ctrlKey: boolean;
  metaKey: boolean;
  shiftKey: boolean;
  altKey: boolean;
  repeat: boolean;
}

export class InputHandler {
  private editor: EditorController;
  private isComposing = false;
  private compositionData = "";

  constructor(editor: EditorController) {
    this.editor = editor;
  }

  handleBeforeInput(event: InputEvent): boolean {
    if (this.isComposing) {
      return true; // Let composition handle it
    }

    const inputType = event.inputType;

    switch (inputType) {
      case "insertText":
        return this.insertText(event.data || "");

      case "insertCompositionText":
        return true; // Handled by composition events

      case "insertParagraph":
        return this.insertParagraph();

      case "deleteContentBackward":
        return this.deleteBackward();

      case "deleteContentForward":
        return this.deleteForward();

      case "formatBold":
        return this.editor.executeCommand("toggleBold");

      case "formatItalic":
        return this.editor.executeCommand("toggleItalic");

      default:
        console.warn(`Unhandled input type: ${inputType}`);
        return true;
    }
  }

  handleCompositionStart(event: InputEvent): void {
    this.isComposing = true;
    this.compositionData = "";

    // Mark selection as composing
    const selection = this.editor.getState().selection;
    if (selection) {
      // Store composition range
    }
  }

  handleCompositionUpdate(event: InputEvent): void {
    this.compositionData = event.data || "";
  }

  handleCompositionEnd(event: InputEvent): void {
    this.isComposing = false;

    if (this.compositionData) {
      this.insertText(this.compositionData);
    }

    this.compositionData = "";
  }

  handleKeyDown(event: KeyboardEvent): boolean {
    // Check for command shortcuts first
    const shortcut = this.normalizeShortcut(event);

    if (this.editor.getCommandRegistry().hasKeybinding(shortcut)) {
      this.editor.getCommandRegistry().executeByKey(shortcut, this.editor);
      return false; // Prevent default
    }

    // Handle special keys
    switch (event.key) {
      case "Enter":
        if (event.shiftKey) {
          return this.insertLineBreak();
        } else {
          return this.insertParagraph();
        }

      case "Backspace":
        return this.deleteBackward();

      case "Delete":
        return this.deleteForward();

      case "Tab":
        if (event.shiftKey) {
          return this.outdent();
        } else {
          return this.indent();
        }

      case "ArrowUp":
      case "ArrowDown":
      case "ArrowLeft":
      case "ArrowRight":
        return this.handleArrowKey(event);

      default:
        return true; // Let default handling occur
    }
  }

  private insertText(text: string): boolean {
    const state = this.editor.getState();
    const selection = state.selection;

    if (!selection) return false;

    const transaction = this.createInsertTextTransaction(text, selection);
    this.editor.dispatch(transaction);

    return false; // Prevent default
  }

  private insertParagraph(): boolean {
    const state = this.editor.getState();
    const selection = state.selection;

    if (!selection) return false;

    // Split block at selection
    const block = state.document.blocks.find(
      (b) => b.id === selection.primaryRange.focus.blockId
    );

    if (!block) return false;

    const splitPoint = selection.primaryRange.focus.offset;
    const beforeContent = block.innerHTML.slice(0, splitPoint);
    const afterContent = block.innerHTML.slice(splitPoint);

    const newBlock = createBlock("core/paragraph", {
      content: afterContent,
    });

    const transaction = createTransaction([
      {
        type: "update",
        blockId: block.id,
        attributes: { content: beforeContent },
      },
      {
        type: "insert",
        position: { after: block.id },
        block: newBlock,
      },
    ]);

    this.editor.dispatch(transaction);

    // Move selection to new block
    this.editor.setSelection(
      SelectionImpl.fromPosition({
        blockId: newBlock.id,
        offset: 0,
      })
    );

    return false;
  }

  private deleteBackward(): boolean {
    const state = this.editor.getState();
    const selection = state.selection;

    if (!selection) return false;

    if (selection.isCollapsed) {
      // Delete single character
      if (selection.primaryRange.focus.offset > 0) {
        const transaction = this.createDeleteTransaction(
          selection.primaryRange.focus.blockId,
          selection.primaryRange.focus.offset - 1,
          1
        );
        this.editor.dispatch(transaction);
      } else {
        // At start of block - merge with previous
        this.mergeToPreviousBlock(selection.primaryRange.focus.blockId);
      }
    } else {
      // Delete selection
      this.deleteSelection(selection);
    }

    return false;
  }

  private normalizeShortcut(event: KeyboardEvent): string {
    const parts: string[] = [];

    if (event.ctrlKey || event.metaKey) parts.push("ctrl");
    if (event.altKey) parts.push("alt");
    if (event.shiftKey) parts.push("shift");

    parts.push(event.key.toLowerCase());

    return parts.join("+");
  }

  // Additional helper methods...
}
```

## Part 5: View Model Bridge (Days 10-11)

### View Integration Interfaces

Create interfaces that framework adapters will implement for rendering.

#### `packages/core/src/view/types.ts`

```typescript
export interface BlockView {
  blockId: string;
  type: string;
  attributes: Record<string, any>;
  content: ContentView[];
  children: BlockView[];
  isSelected: boolean;
  isFocused: boolean;

  // Computed styles
  className?: string;
  style?: Record<string, any>;
}

export interface ContentView {
  type: "text" | "mark" | "widget";
  text?: string;
  marks?: Mark[];
  widget?: WidgetView;
}

export interface WidgetView {
  type: string;
  props: Record<string, any>;
  isInline: boolean;
  isEditable: boolean;
}

export interface ViewUpdate {
  state: EditorState;
  previousState: EditorState;
  transactions: Transaction[];

  // What changed
  docChanged: boolean;
  selectionChanged: boolean;
  focusChanged: boolean;

  // Affected blocks
  changedBlocks: Set<string>;
  addedBlocks: Set<string>;
  removedBlocks: Set<string>;
}

export interface ViewPlugin {
  update(update: ViewUpdate): void;
  destroy(): void;
}
```

#### `packages/core/src/view/ViewModel.ts`

```typescript
export class ViewModel {
  private editor: EditorController;
  private views = new Map<string, BlockView>();
  private plugins: ViewPlugin[] = [];

  constructor(editor: EditorController) {
    this.editor = editor;

    // Subscribe to state changes
    editor.subscribe((event) => {
      if (event.type === "state:change") {
        this.updateViews(event.data);
      }
    });

    // Initial build
    this.buildViews(editor.getState());
  }

  getBlockView(blockId: string): BlockView | undefined {
    return this.views.get(blockId);
  }

  getAllViews(): BlockView[] {
    return Array.from(this.views.values());
  }

  getRootViews(): BlockView[] {
    return this.editor
      .getState()
      .document.blocks.map((block) => this.views.get(block.id))
      .filter(Boolean) as BlockView[];
  }

  private buildViews(state: EditorState): void {
    this.views.clear();

    for (const block of state.document.blocks) {
      this.buildBlockView(block, state);
    }
  }

  private buildBlockView(block: Block, state: EditorState): BlockView {
    const selection = state.selection;
    const isSelected = selection?.selectedBlocks.includes(block.id) ?? false;
    const isFocused = selection?.primaryRange.focus.blockId === block.id;

    const blockConfig = this.editor.getBlockRegistry().get(block.type);
    const supports = blockConfig?.supports || {};

    // Build class names from supports
    const classNames: string[] = [`wp-block-${block.type.replace("/", "-")}`];

    if (block.attributes.align && supports.align) {
      classNames.push(`has-text-align-${block.attributes.align}`);
    }

    if (block.attributes.className && supports.className) {
      classNames.push(block.attributes.className);
    }

    // Build content view
    const content = this.buildContentView(block);

    // Build child views
    const children = block.children.map((child) =>
      this.buildBlockView(child, state)
    );

    const view: BlockView = {
      blockId: block.id,
      type: block.type,
      attributes: block.attributes,
      content,
      children,
      isSelected,
      isFocused,
      className: classNames.join(" "),
    };

    this.views.set(block.id, view);

    return view;
  }

  private buildContentView(block: Block): ContentView[] {
    // Parse innerHTML into content view
    // This would use a proper HTML parser in production

    if (!block.innerHTML) return [];

    // Simplified - just create text node
    return [
      {
        type: "text",
        text: block.innerHTML,
      },
    ];
  }

  private updateViews(update: StateChangeEvent): void {
    const viewUpdate: ViewUpdate = {
      state: update.newState,
      previousState: update.oldState,
      transactions: [], // Would need to track
      docChanged: update.newState.document !== update.oldState.document,
      selectionChanged: update.newState.selection !== update.oldState.selection,
      focusChanged: false, // Would need to track focus
      changedBlocks: new Set(),
      addedBlocks: new Set(),
      removedBlocks: new Set(),
    };

    // Diff documents to find changes
    if (viewUpdate.docChanged) {
      this.diffDocuments(
        update.oldState.document,
        update.newState.document,
        viewUpdate
      );
    }

    // Update affected views
    for (const blockId of viewUpdate.changedBlocks) {
      const block = this.findBlock(update.newState.document, blockId);
      if (block) {
        this.buildBlockView(block, update.newState);
      }
    }

    // Update plugins
    for (const plugin of this.plugins) {
      plugin.update(viewUpdate);
    }
  }

  private diffDocuments(
    oldDoc: Document,
    newDoc: Document,
    update: ViewUpdate
  ): void {
    // Simple diff - production would use more efficient algorithm
    const oldBlocks = new Set(this.collectAllBlockIds(oldDoc));
    const newBlocks = new Set(this.collectAllBlockIds(newDoc));

    for (const blockId of oldBlocks) {
      if (!newBlocks.has(blockId)) {
        update.removedBlocks.add(blockId);
        this.views.delete(blockId);
      }
    }

    for (const blockId of newBlocks) {
      if (!oldBlocks.has(blockId)) {
        update.addedBlocks.add(blockId);
      } else {
        // Check if changed
        const oldBlock = this.findBlock(oldDoc, blockId);
        const newBlock = this.findBlock(newDoc, blockId);

        if (oldBlock && newBlock) {
          if (
            oldBlock.innerHTML !== newBlock.innerHTML ||
            !this.shallowEqual(oldBlock.attributes, newBlock.attributes)
          ) {
            update.changedBlocks.add(blockId);
          }
        }
      }
    }
  }

  private collectAllBlockIds(doc: Document): string[] {
    const ids: string[] = [];

    const collect = (blocks: Block[]) => {
      for (const block of blocks) {
        ids.push(block.id);
        collect(block.children);
      }
    };

    collect(doc.blocks);
    return ids;
  }

  private findBlock(doc: Document, blockId: string): Block | undefined {
    const find = (blocks: Block[]): Block | undefined => {
      for (const block of blocks) {
        if (block.id === blockId) return block;
        const found = find(block.children);
        if (found) return found;
      }
    };

    return find(doc.blocks);
  }

  private shallowEqual(a: any, b: any): boolean {
    const keysA = Object.keys(a);
    const keysB = Object.keys(b);

    if (keysA.length !== keysB.length) return false;

    for (const key of keysA) {
      if (a[key] !== b[key]) return false;
    }

    return true;
  }

  registerPlugin(plugin: ViewPlugin): void {
    this.plugins.push(plugin);
  }

  unregisterPlugin(plugin: ViewPlugin): void {
    const index = this.plugins.indexOf(plugin);
    if (index >= 0) {
      this.plugins[index].destroy();
      this.plugins.splice(index, 1);
    }
  }

  destroy(): void {
    for (const plugin of this.plugins) {
      plugin.destroy();
    }
    this.plugins = [];
    this.views.clear();
  }
}
```

## Part 6: Testing Strategy (Days 12-13)

### Test Coverage Requirements

Each component needs comprehensive testing:

#### Block Registry Tests

```typescript
// packages/core/src/blocks/__tests__/BlockRegistry.test.ts

describe("BlockRegistry", () => {
  let registry: BlockRegistry;
  let eventEmitter: EventEmitter;

  beforeEach(() => {
    eventEmitter = new EventEmitter();
    registry = new BlockRegistry(eventEmitter);
  });

  describe("registration", () => {
    test("registers valid block configuration", () => {
      registry.register(paragraphBlock);
      expect(registry.has("core/paragraph")).toBe(true);
    });

    test("throws on duplicate registration", () => {
      registry.register(paragraphBlock);
      expect(() => registry.register(paragraphBlock)).toThrow(
        'Block "core/paragraph" is already registered'
      );
    });

    test("validates block name format", () => {
      const invalidBlock = { ...paragraphBlock, name: "invalid" };
      expect(() => registry.register(invalidBlock)).toThrow(
        "Invalid block name"
      );
    });

    test("emits registration event", () => {
      const listener = jest.fn();
      eventEmitter.on("block:register", listener);

      registry.register(paragraphBlock);

      expect(listener).toHaveBeenCalledWith({
        name: "core/paragraph",
        config: paragraphBlock,
      });
    });
  });

  describe("validation", () => {
    beforeEach(() => {
      registry.register(paragraphBlock);
      registry.register(headingBlock);
    });

    test("validates block attributes against schema", () => {
      const block = createBlock("core/paragraph", {
        content: "Hello",
        align: "left",
      });

      const result = registry.validate(block);
      expect(result.valid).toBe(true);
    });

    test("returns errors for invalid attributes", () => {
      const block = createBlock("core/paragraph", {
        content: 123, // Should be string
        align: "invalid",
      });

      const result = registry.validate(block);
      expect(result.valid).toBe(false);
      expect(result.errors).toHaveLength(2);
    });

    test("validates parent-child relationships", () => {
      // Test nesting rules
    });

    test("runs custom validation when provided", () => {
      const customValidation = jest.fn().mockReturnValue({ valid: true });

      const blockWithValidation = {
        ...paragraphBlock,
        validate: customValidation,
      };

      registry.register(blockWithValidation);

      const block = createBlock(blockWithValidation.name, {});
      registry.validate(block);

      expect(customValidation).toHaveBeenCalled();
    });
  });

  describe("transforms", () => {
    beforeEach(() => {
      registry.register(paragraphBlock);
      registry.register(headingBlock);
    });

    test("finds applicable transforms between blocks", () => {
      const transforms = registry.findTransforms(
        "core/paragraph",
        "core/heading"
      );

      expect(transforms.length).toBeGreaterThan(0);
    });

    test("applies transform to block", () => {
      const block = createBlock("core/paragraph", {
        content: "Hello World",
      });

      const transforms = registry.findTransforms(
        "core/paragraph",
        "core/heading"
      );

      const result = registry.applyTransform(block, transforms[0]);

      expect(result.type).toBe("core/heading");
      expect(result.attributes.content).toBe("Hello World");
    });

    test("validates transform output", () => {
      const invalidTransform: BlockTransform = {
        type: "block",
        transform: () => ({ invalid: "block" }),
      };

      const block = createBlock("core/paragraph", {});

      expect(() => registry.applyTransform(block, invalidTransform)).toThrow(
        "Transform produced invalid block"
      );
    });
  });

  describe("serialization", () => {
    test("serializes block to HTML comment format", () => {
      registry.register(paragraphBlock);

      const block = createBlock("core/paragraph", {
        content: "Hello World",
        align: "center",
      });

      const html = registry.serialize(block);

      expect(html).toContain("<!-- wp:core/paragraph");
      expect(html).toContain('"align":"center"');
      expect(html).toContain("Hello World");
    });

    test("uses custom save function when provided", () => {
      const customSave = jest.fn().mockReturnValue("<custom>output</custom>");

      const blockWithSave = {
        ...paragraphBlock,
        save: customSave,
      };

      registry.register(blockWithSave);

      const block = createBlock(blockWithSave.name, {});
      const html = registry.serialize(block);

      expect(customSave).toHaveBeenCalled();
      expect(html).toBe("<custom>output</custom>");
    });
  });
});
```

#### Selection System Tests

```typescript
describe("Selection", () => {
  describe("construction", () => {
    test("creates collapsed selection from position", () => {
      const position = { blockId: "block-1", offset: 5 };
      const selection = SelectionImpl.fromPosition(position);

      expect(selection.isCollapsed).toBe(true);
      expect(selection.primaryRange.anchor).toEqual(position);
      expect(selection.primaryRange.focus).toEqual(position);
    });

    test("creates range selection", () => {
      const anchor = { blockId: "block-1", offset: 5 };
      const focus = { blockId: "block-1", offset: 10 };
      const selection = SelectionImpl.fromRange(anchor, focus);

      expect(selection.isCollapsed).toBe(false);
      expect(selection.startPosition).toEqual(anchor);
      expect(selection.endPosition).toEqual(focus);
    });
  });

  describe("manipulation", () => {
    test("extends selection", () => {
      const anchor = { blockId: "block-1", offset: 5 };
      const selection = SelectionImpl.fromPosition(anchor);

      const newFocus = { blockId: "block-1", offset: 10 };
      const extended = selection.extend(newFocus);

      expect(extended.isCollapsed).toBe(false);
      expect(extended.primaryRange.anchor).toEqual(anchor);
      expect(extended.primaryRange.focus).toEqual(newFocus);
    });

    test("collapses selection", () => {
      const anchor = { blockId: "block-1", offset: 5 };
      const focus = { blockId: "block-1", offset: 10 };
      const selection = SelectionImpl.fromRange(anchor, focus);

      const collapsed = selection.collapse();

      expect(collapsed.isCollapsed).toBe(true);
      expect(collapsed.primaryRange.focus).toEqual(focus);
    });

    test("supports multiple ranges", () => {
      const range1 = {
        anchor: { blockId: "block-1", offset: 0 },
        focus: { blockId: "block-1", offset: 5 },
      };

      const range2 = {
        anchor: { blockId: "block-2", offset: 0 },
        focus: { blockId: "block-2", offset: 3 },
      };

      const selection = new SelectionImpl([range1, range2]);

      expect(selection.ranges).toHaveLength(2);
      expect(selection.selectedBlocks).toContain("block-1");
      expect(selection.selectedBlocks).toContain("block-2");
    });
  });

  describe("mapping", () => {
    test("maps selection through insertion", () => {
      const selection = SelectionImpl.fromPosition({
        blockId: "block-1",
        offset: 5,
      });

      const map = new PositionMap();
      map.addInsertion("block-1", 3, 2); // Insert 2 chars at offset 3

      const mapped = selection.map(map);

      expect(mapped?.primaryRange.focus.offset).toBe(7); // 5 + 2
    });

    test("returns null when selection deleted", () => {
      const selection = SelectionImpl.fromPosition({
        blockId: "block-1",
        offset: 5,
      });

      const map = new PositionMap();
      map.addBlockDeletion("block-1");

      const mapped = selection.map(map);

      expect(mapped).toBeNull();
    });
  });
});
```

## Phase 3 Deliverables Checklist

### Week 1 Deliverables

- [ ] **Transaction Queue Implementation**
  - [ ] TransactionQueue class with sequential processing
  - [ ] Updated EditorController without re-entrancy issues
  - [ ] Working undo/redo commands
  - [ ] All Phase 2 tests passing

- [ ] **Block Registry Core**
  - [ ] BlockConfiguration interface with full type definitions
  - [ ] BlockRegistry class with registration/validation
  - [ ] Zod schema generation from attributes
  - [ ] Block validation with error reporting
  - [ ] Transform system for block conversions

- [ ] **Built-in Blocks**
  - [ ] Paragraph block with rich text support
  - [ ] Heading block with 6 levels
  - [ ] List blocks (ordered/unordered)
  - [ ] Image block with caption
  - [ ] Quote block
  - [ ] Code block

### Week 2 Deliverables

- [ ] **Selection System**
  - [ ] Selection class with range support
  - [ ] Position mapping through transactions
  - [ ] Multi-selection support
  - [ ] Selection validation and normalization
  - [ ] Integration with transaction system

- [ ] **Input Handling**
  - [ ] InputHandler class for DOM events
  - [ ] beforeinput event processing
  - [ ] Composition event support (IME)
  - [ ] Keyboard shortcut handling
  - [ ] Text insertion transactions
  - [ ] Block splitting/merging

- [ ] **View Model**
  - [ ] BlockView interface for rendering
  - [ ] ViewModel class managing view state
  - [ ] ViewPlugin system for extensions
  - [ ] Efficient view diffing
  - [ ] Change tracking for renders

- [ ] **Testing**
  - [ ] 90%+ unit test coverage
  - [ ] Integration tests for workflows
  - [ ] Performance benchmarks
  - [ ] All tests passing

### Success Metrics

- **Functionality**: All core editing operations work (typing, selection, block operations)
- **Performance**: < 16ms response time for user input
- **Quality**: Zero TypeScript errors, all tests passing
- **Architecture**: Clean separation between core and view layers
- **Documentation**: Complete TSDoc comments on all public APIs

## Risk Mitigation

### Technical Risks

1. **Performance with Large Documents**
   - Risk: Tree rebuilding on every transaction could be slow
   - Mitigation: Implement structural sharing in Phase 4
   - Measurement: Benchmark with 1000+ blocks

2. **Selection Complexity**
   - Risk: Cross-block selections are complex
   - Mitigation: Start with single-block, add multi-block later
   - Fallback: Use simplified selection model initially

3. **Browser Compatibility**
   - Risk: Input events vary across browsers
   - Mitigation: Test in Chrome, Firefox, Safari, Edge
   - Solution: Use feature detection and polyfills

### Schedule Risks

1. **Re-entrancy Fix Complexity**
   - Risk: Could take longer than 1 day
   - Mitigation: Have backup approach (queue bypass for history)
   - Checkpoint: Reassess after 4 hours

2. **Input Handling Complexity**
   - Risk: IME/composition is notoriously difficult
   - Mitigation: Use battle-tested patterns from ProseMirror
   - Fallback: Basic Western text input first, IME later

## Conclusion

Phase 3 establishes the critical infrastructure between Phase 2's transaction system and Phase 4's rendering layer. The block registry provides the schema-driven foundation that makes the editor extensible, while the selection system enables actual text editing. The input handler bridges DOM events to our transaction model, maintaining the immutable, transaction-based architecture.

By the end of Phase 3, we'll have:

- A working block type system matching Gutenberg's flexibility
- Selection management that maintains consistency through document changes
- Input handling that converts user actions to transactions
- A view model ready for framework-specific rendering

This positions us perfectly for Phase 4, where we'll build the React adapter and create the actual user interface components.
