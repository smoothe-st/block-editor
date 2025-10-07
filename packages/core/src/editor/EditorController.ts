/**
 * EditorController is the central coordinator for all editor operations
 * Manages state, transactions, history, commands, and events
 */

import type {
  EditorState,
  EditorConfig,
  Transaction,
  Plugin,
  CommandDefinition,
  UnsubscribeFn,
  EventMap,
  EventListener,
  Document,
  Selection,
} from '../types/index.js'
import { DocumentModel } from '../document/Document.js'
import { EventEmitter } from '../events/EventEmitter.js'
import { TransactionProcessor } from '../transaction/TransactionProcessor.js'
import { HistoryManager } from '../history/HistoryManager.js'
import { CommandRegistry } from '../commands/CommandRegistry.js'
import { builtInCommands } from '../commands/builtInCommands.js'
import { TransactionQueue } from './TransactionQueue.js'

/**
 * Change listener for state changes
 */
export type ChangeListener = EventListener<EventMap['state:change']>

/**
 * EditorController manages all editor state and operations
 *
 * @example
 * ```typescript
 * const editor = new EditorController({
 *   initialState: {
 *     document: DocumentModel.create({ title: 'My Document' })
 *   },
 *   history: {
 *     maxSize: 100
 *   }
 * })
 *
 * // Subscribe to changes
 * const unsubscribe = editor.subscribe((event) => {
 *   console.log('State changed:', event.state)
 * })
 *
 * // Execute commands
 * editor.executeCommand('insertBlock', 'paragraph', {})
 *
 * // Dispatch transactions
 * editor.dispatch(transaction)
 *
 * // Cleanup
 * unsubscribe()
 * ```
 *
 * @public
 */
export class EditorController {
  private state: EditorState
  private eventEmitter: EventEmitter
  private transactionProcessor: TransactionProcessor
  private historyManager: HistoryManager
  private commandRegistry: CommandRegistry
  private transactionQueue: TransactionQueue
  private plugins: Map<string, Plugin>
  private destroyed: boolean = false

  constructor(config: EditorConfig = {}) {
    // Initialize with empty document or provided initial state
    this.state = this.initializeState(config)

    // Initialize subsystems
    this.eventEmitter = new EventEmitter()
    this.transactionProcessor = new TransactionProcessor(this.eventEmitter)
    this.historyManager = new HistoryManager(config.history)
    this.commandRegistry = new CommandRegistry()
    this.transactionQueue = new TransactionQueue(
      this.processTransaction.bind(this)
    )
    this.plugins = new Map()

    // Enable debug mode if configured
    if (config.debug) {
      this.eventEmitter.setDebugMode(true)
    }

    // Register built-in commands
    for (const command of builtInCommands) {
      this.commandRegistry.register(command)
    }

    // Initialize plugins if provided
    if (config.plugins) {
      this.initializePlugins(config.plugins)
    }
  }

  /**
   * Initialize editor state from config
   */
  private initializeState(config: EditorConfig): EditorState {
    const document =
      config.document ??
      config.initialState?.document ??
      DocumentModel.create()
    const selection = config.initialState?.selection ?? null

    return {
      document,
      selection,
      metadata: {
        version: '1.0.0',
        lastModified: Date.now(),
        transactionCount: 0,
      },
    }
  }

  /**
   * Initialize plugins
   */
  private initializePlugins(plugins: readonly Plugin[]): void {
    for (const plugin of plugins) {
      this.plugins.set(plugin.name, plugin)

      // Register plugin commands
      if (plugin.commands) {
        for (const command of plugin.commands) {
          this.commandRegistry.register(command)
        }
      }

      // Initialize plugin
      if (plugin.init) {
        const result = plugin.init(this)
        if (result instanceof Promise) {
          result.catch((error: Error) => {
            console.error(`Error initializing plugin ${plugin.name}:`, error)
          })
        }
      }
    }
  }

  // ============================================================================
  // Public API
  // ============================================================================

  /**
   * Get current editor state (readonly copy)
   *
   * @returns Current editor state
   */
  public getState(): Readonly<EditorState> {
    return Object.freeze({ ...this.state })
  }

  /**
   * Get current document (readonly)
   *
   * @returns Current document
   */
  public getDocument(): Readonly<Document> {
    return this.state.document
  }

  /**
   * Get current selection
   *
   * @returns Current selection or null
   */
  public getSelection(): Selection | null {
    return this.state.selection
  }

  /**
   * Set selection
   *
   * @param selection - New selection
   */
  public setSelection(selection: Selection | null): void {
    const prevSelection = this.state.selection
    this.state = {
      ...this.state,
      selection,
    }

    this.eventEmitter.emit('selection:change', {
      selection,
      prevSelection,
    })
  }

  /**
   * Dispatch a transaction
   * Validates, applies, and records the transaction
   * Transactions are queued and processed sequentially
   *
   * @param transaction - Transaction to dispatch
   * @returns Promise that resolves when transaction is processed
   */
  public async dispatch(transaction: Transaction): Promise<boolean> {
    if (this.destroyed) {
      throw new Error('Editor has been destroyed')
    }

    // Use queue to handle sequential processing
    // This allows nested dispatches (e.g., undo/redo commands)
    return this.transactionQueue.enqueue(
      transaction,
      (transaction.meta?.source as 'user' | 'history' | 'collaboration' | 'api') ??
        'user'
    )
  }

  /**
   * Subscribe to state changes
   *
   * @param listener - Change listener
   * @returns Cleanup function
   */
  public subscribe(listener: ChangeListener): UnsubscribeFn {
    return this.eventEmitter.on('state:change', listener)
  }

  /**
   * Subscribe to any event
   *
   * @param event - Event name
   * @param listener - Event listener
   * @returns Cleanup function
   */
  public on<K extends keyof EventMap>(
    event: K,
    listener: EventListener<EventMap[K]>
  ): UnsubscribeFn {
    return this.eventEmitter.on(event, listener)
  }

  /**
   * Emit an event
   *
   * @param event - Event name
   * @param data - Event data
   * @returns True if event was not cancelled
   */
  public async emit<K extends keyof EventMap>(
    event: K,
    data: EventMap[K]
  ): Promise<boolean> {
    return this.eventEmitter.emit(event, data)
  }

  /**
   * Execute a command by name
   *
   * @param name - Command name
   * @param args - Command arguments
   * @returns True if command executed successfully
   */
  public executeCommand(name: string, ...args: unknown[]): boolean {
    const result = this.commandRegistry.execute(name, this, ...args)

    // Emit command execute event
    this.eventEmitter.emit('command:execute', {
      commandName: name,
      args,
      success: result === true || result instanceof Promise,
    })

    return result === true || result instanceof Promise
  }

  /**
   * Register a command
   *
   * @param command - Command definition
   */
  public registerCommand(command: CommandDefinition): void {
    this.commandRegistry.register(command)
  }

  /**
   * Check if a command is registered
   *
   * @param name - Command name
   * @returns True if command exists
   */
  public hasCommand(name: string): boolean {
    return this.commandRegistry.hasCommand(name)
  }

  /**
   * Get history manager (for advanced use cases)
   *
   * @returns History manager
   */
  public getHistoryManager(): HistoryManager {
    return this.historyManager
  }

  /**
   * Get transaction processor (for advanced use cases)
   *
   * @returns Transaction processor
   */
  public getTransactionProcessor(): TransactionProcessor {
    return this.transactionProcessor
  }

  /**
   * Get command registry (for advanced use cases)
   *
   * @returns Command registry
   */
  public getCommandRegistry(): CommandRegistry {
    return this.commandRegistry
  }

  /**
   * Get transaction queue (for advanced use cases)
   *
   * @returns Transaction queue
   */
  public getTransactionQueue(): TransactionQueue {
    return this.transactionQueue
  }

  /**
   * Destroy the editor and cleanup resources
   */
  public async destroy(): Promise<void> {
    this.destroyed = true

    // Clear pending transactions
    this.transactionQueue.clear()

    // Destroy plugins
    for (const plugin of this.plugins.values()) {
      if (plugin.destroy) {
        await plugin.destroy()
      }
    }

    // Clear all listeners
    this.eventEmitter.removeAllListeners()

    // Clear history
    this.historyManager.clear()
  }

  // ============================================================================
  // Transaction Processing
  // ============================================================================

  /**
   * Process a transaction
   * Handles validation, application, and event emission
   * Called by TransactionQueue
   *
   * @returns True if transaction was successfully applied
   */
  private async processTransaction(transaction: Transaction): Promise<boolean> {
    try {
      // Emit before event (can cancel transaction)
      const shouldProceed = await this.eventEmitter.emit('transaction:before', {
        transaction,
        state: this.state,
      })

      if (!shouldProceed) {
        return false
      }

      // Validate transaction
      const validation = this.transactionProcessor.validate(
        transaction,
        this.state
      )
      if (!validation.valid) {
        const errorMessages = validation.errors?.map(e => e.message).join(', ') ?? 'Unknown error'
        throw new Error(`Invalid transaction: ${errorMessages}`)
      }

      // Apply transaction
      const newState = this.transactionProcessor.apply(transaction, this.state)

      // Update state
      const prevState = this.state
      this.state = newState

      // Add to history (unless meta says not to)
      const addToHistory = transaction.meta?.addToHistory !== false
      if (addToHistory) {
        this.historyManager.push(transaction)
      }

      // Emit after event
      await this.eventEmitter.emit('transaction:after', {
        transaction,
        prevState,
        state: this.state,
      })

      // Emit state change
      await this.eventEmitter.emit('state:change', {
        prevState,
        state: this.state,
        transaction,
      })

      // Emit document change if document changed
      if (prevState.document !== this.state.document) {
        await this.eventEmitter.emit('document:change', {
          document: this.state.document,
          prevDocument: prevState.document,
        })
      }

      return true
    } catch (error) {
      console.error('Error processing transaction:', error)
      throw error
    }
  }
}
