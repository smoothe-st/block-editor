/**
 * Type-safe event emitter for editor events
 * Supports both synchronous and asynchronous event handlers
 * with automatic cleanup and wildcard listening
 */

import type { EventMap, EventListener, UnsubscribeFn } from '../types/index.js'

/**
 * Type-safe event emitter with support for cancellation and wildcard listeners
 *
 * @example
 * ```typescript
 * const emitter = new EventEmitter()
 *
 * // Subscribe to specific event
 * const unsubscribe = emitter.on('state:change', (event) => {
 *   console.log('State changed:', event.state)
 * })
 *
 * // Subscribe to all events
 * emitter.onAny((event, eventName) => {
 *   console.log('Event:', eventName, event)
 * })
 *
 * // Cleanup
 * unsubscribe()
 * ```
 *
 * @public
 */
export class EventEmitter {
  private listeners: Map<keyof EventMap, Set<EventListener>>
  private wildcardListeners: Set<EventListener>
  private debugMode: boolean = false

  constructor() {
    this.listeners = new Map()
    this.wildcardListeners = new Set()
  }

  /**
   * Subscribe to a specific event
   *
   * @param event - Event name to listen for
   * @param listener - Event handler function
   * @returns Cleanup function to unsubscribe
   *
   * @example
   * ```typescript
   * const cleanup = emitter.on('state:change', (event) => {
   *   console.log('State changed')
   * })
   *
   * // Later, cleanup
   * cleanup()
   * ```
   */
  public on<K extends keyof EventMap>(
    event: K,
    listener: EventListener<EventMap[K]>
  ): UnsubscribeFn {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, new Set())
    }

    const eventListeners = this.listeners.get(event)!
    eventListeners.add(listener as EventListener)

    // Return cleanup function
    return () => {
      eventListeners.delete(listener as EventListener)
      if (eventListeners.size === 0) {
        this.listeners.delete(event)
      }
    }
  }

  /**
   * Subscribe to an event for a single execution
   * Automatically unsubscribes after first invocation
   *
   * @param event - Event name to listen for
   * @param listener - Event handler function
   * @returns Cleanup function to unsubscribe early
   */
  public once<K extends keyof EventMap>(
    event: K,
    listener: EventListener<EventMap[K]>
  ): UnsubscribeFn {
    const wrappedListener: EventListener<EventMap[K]> = async (data: EventMap[K]) => {
      cleanup()
      return await listener(data)
    }

    const cleanup = this.on(event, wrappedListener)
    return cleanup
  }

  /**
   * Emit an event to all subscribed listeners
   *
   * @param event - Event name to emit
   * @param data - Event payload
   * @returns Promise resolving to true if event completed, false if cancelled
   *
   * @example
   * ```typescript
   * // Normal event
   * await emitter.emit('state:change', {
   *   prevState: oldState,
   *   state: newState,
   *   transaction
   * })
   *
   * // Cancellable event
   * const shouldProceed = await emitter.emit('transaction:before', {
   *   transaction,
   *   state
   * })
   *
   * if (!shouldProceed) {
   *   console.log('Transaction cancelled by listener')
   * }
   * ```
   */
  public async emit<K extends keyof EventMap>(
    event: K,
    data: EventMap[K]
  ): Promise<boolean> {
    // Debug logging
    if (this.debugMode) {
      console.log(`[Event] ${String(event)}`, data)
    }

    // Notify wildcard listeners
    for (const listener of this.wildcardListeners) {
      await listener({ event, data })
    }

    // Get event-specific listeners
    const eventListeners = this.listeners.get(event)
    if (!eventListeners || eventListeners.size === 0) {
      return true
    }

    // Execute listeners
    for (const listener of eventListeners) {
      const result = await listener(data)

      // If any listener returns false, stop propagation
      if (result === false) {
        return false
      }
    }

    return true
  }

  /**
   * Subscribe to all events (wildcard listener)
   * Useful for debugging or logging
   *
   * @param listener - Handler called for every event
   * @returns Cleanup function
   *
   * @example
   * ```typescript
   * const cleanup = emitter.onAny((payload) => {
   *   console.log('Event:', payload.event, payload.data)
   * })
   * ```
   */
  public onAny(listener: EventListener): UnsubscribeFn {
    this.wildcardListeners.add(listener)
    return () => this.wildcardListeners.delete(listener)
  }

  /**
   * Remove all listeners for a specific event, or all events
   *
   * @param event - Optional event name. If omitted, removes all listeners
   *
   * @example
   * ```typescript
   * // Remove all listeners for specific event
   * emitter.removeAllListeners('state:change')
   *
   * // Remove all listeners for all events
   * emitter.removeAllListeners()
   * ```
   */
  public removeAllListeners(event?: keyof EventMap): void {
    if (event) {
      this.listeners.delete(event)
    } else {
      this.listeners.clear()
      this.wildcardListeners.clear()
    }
  }

  /**
   * Enable or disable debug logging
   * When enabled, logs all events to console
   *
   * @param enabled - Whether debug mode should be enabled
   */
  public setDebugMode(enabled: boolean): void {
    this.debugMode = enabled
  }

  /**
   * Get listener count for an event
   * Useful for testing and diagnostics
   *
   * @param event - Event name
   * @returns Number of listeners for this event
   */
  public listenerCount(event: keyof EventMap): number {
    const eventListeners = this.listeners.get(event)
    return eventListeners ? eventListeners.size : 0
  }

  /**
   * Get count of wildcard listeners
   *
   * @returns Number of wildcard listeners
   */
  public wildcardListenerCount(): number {
    return this.wildcardListeners.size
  }

  /**
   * Check if there are any listeners for an event
   *
   * @param event - Event name
   * @returns True if there are listeners
   */
  public hasListeners(event: keyof EventMap): boolean {
    return this.listenerCount(event) > 0
  }
}
