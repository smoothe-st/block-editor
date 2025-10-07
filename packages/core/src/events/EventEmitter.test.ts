/**
 * Tests for EventEmitter
 */

import { describe, it, expect, beforeEach, vi } from 'vitest'
import { EventEmitter } from './EventEmitter.js'
import type { StateChangeEvent, TransactionBeforeEvent } from '../types/index.js'

describe('EventEmitter', () => {
  let emitter: EventEmitter

  beforeEach(() => {
    emitter = new EventEmitter()
  })

  describe('on()', () => {
    it('should register event listener', () => {
      const listener = vi.fn()
      emitter.on('state:change', listener)

      expect(emitter.listenerCount('state:change')).toBe(1)
    })

    it('should return cleanup function', () => {
      const listener = vi.fn()
      const cleanup = emitter.on('state:change', listener)

      expect(emitter.listenerCount('state:change')).toBe(1)

      cleanup()

      expect(emitter.listenerCount('state:change')).toBe(0)
    })

    it('should allow multiple listeners for same event', () => {
      const listener1 = vi.fn()
      const listener2 = vi.fn()

      emitter.on('state:change', listener1)
      emitter.on('state:change', listener2)

      expect(emitter.listenerCount('state:change')).toBe(2)
    })

    it('should handle cleanup when last listener removed', () => {
      const listener1 = vi.fn()
      const listener2 = vi.fn()

      const cleanup1 = emitter.on('state:change', listener1)
      const cleanup2 = emitter.on('state:change', listener2)

      cleanup1()
      expect(emitter.listenerCount('state:change')).toBe(1)

      cleanup2()
      expect(emitter.listenerCount('state:change')).toBe(0)
    })
  })

  describe('once()', () => {
    it('should auto-unsubscribe after first call', async () => {
      const listener = vi.fn()
      emitter.once('state:change', listener)

      expect(emitter.listenerCount('state:change')).toBe(1)

      const event: StateChangeEvent = {
        prevState: {} as any,
        state: {} as any,
        transaction: {} as any,
      }

      await emitter.emit('state:change', event)

      expect(listener).toHaveBeenCalledTimes(1)
      expect(emitter.listenerCount('state:change')).toBe(0)
    })

    it('should allow early cleanup', () => {
      const listener = vi.fn()
      const cleanup = emitter.once('state:change', listener)

      expect(emitter.listenerCount('state:change')).toBe(1)

      cleanup()

      expect(emitter.listenerCount('state:change')).toBe(0)
    })

    it('should not be called if cleaned up before emit', async () => {
      const listener = vi.fn()
      const cleanup = emitter.once('state:change', listener)

      cleanup()

      await emitter.emit('state:change', {} as any)

      expect(listener).not.toHaveBeenCalled()
    })
  })

  describe('emit()', () => {
    it('should call all registered listeners', async () => {
      const listener1 = vi.fn()
      const listener2 = vi.fn()

      emitter.on('state:change', listener1)
      emitter.on('state:change', listener2)

      const event: StateChangeEvent = {
        prevState: {} as any,
        state: {} as any,
        transaction: {} as any,
      }

      await emitter.emit('state:change', event)

      expect(listener1).toHaveBeenCalledWith(event)
      expect(listener2).toHaveBeenCalledWith(event)
    })

    it('should pass event data to listeners', async () => {
      const listener = vi.fn()
      emitter.on('state:change', listener)

      const event: StateChangeEvent = {
        prevState: { document: {} } as any,
        state: { document: {} } as any,
        transaction: { id: 'test' } as any,
      }

      await emitter.emit('state:change', event)

      expect(listener).toHaveBeenCalledWith(event)
      const callArg = listener.mock.calls[0][0]
      expect(callArg.transaction.id).toBe('test')
    })

    it('should return true when no cancellation', async () => {
      const listener = vi.fn()
      emitter.on('state:change', listener)

      const result = await emitter.emit('state:change', {} as any)

      expect(result).toBe(true)
    })

    it('should return false when listener returns false', async () => {
      const listener = vi.fn().mockReturnValue(false)
      emitter.on('transaction:before', listener)

      const result = await emitter.emit('transaction:before', {} as any)

      expect(result).toBe(false)
    })

    it('should stop propagation when listener returns false', async () => {
      const listener1 = vi.fn().mockReturnValue(false)
      const listener2 = vi.fn()

      emitter.on('transaction:before', listener1)
      emitter.on('transaction:before', listener2)

      await emitter.emit('transaction:before', {} as any)

      expect(listener1).toHaveBeenCalled()
      expect(listener2).not.toHaveBeenCalled()
    })

    it('should handle async listeners', async () => {
      const listener = vi.fn().mockResolvedValue(undefined)
      emitter.on('state:change', listener)

      await emitter.emit('state:change', {} as any)

      expect(listener).toHaveBeenCalled()
    })

    it('should return true when no listeners', async () => {
      const result = await emitter.emit('state:change', {} as any)

      expect(result).toBe(true)
    })
  })

  describe('onAny()', () => {
    it('should receive all events', async () => {
      const wildcardListener = vi.fn()
      emitter.onAny(wildcardListener)

      await emitter.emit('state:change', {} as any)
      await emitter.emit('transaction:before', {} as any)
      await emitter.emit('block:insert', {} as any)

      expect(wildcardListener).toHaveBeenCalledTimes(3)
    })

    it('should receive event name and data', async () => {
      const wildcardListener = vi.fn()
      emitter.onAny(wildcardListener)

      const event: StateChangeEvent = {
        prevState: {} as any,
        state: {} as any,
        transaction: {} as any,
      }

      await emitter.emit('state:change', event)

      expect(wildcardListener).toHaveBeenCalledWith({
        event: 'state:change',
        data: event,
      })
    })

    it('should return cleanup function', () => {
      const listener = vi.fn()
      const cleanup = emitter.onAny(listener)

      expect(emitter.wildcardListenerCount()).toBe(1)

      cleanup()

      expect(emitter.wildcardListenerCount()).toBe(0)
    })
  })

  describe('removeAllListeners()', () => {
    it('should remove listeners for specific event', () => {
      emitter.on('state:change', vi.fn())
      emitter.on('state:change', vi.fn())
      emitter.on('block:insert', vi.fn())

      expect(emitter.listenerCount('state:change')).toBe(2)
      expect(emitter.listenerCount('block:insert')).toBe(1)

      emitter.removeAllListeners('state:change')

      expect(emitter.listenerCount('state:change')).toBe(0)
      expect(emitter.listenerCount('block:insert')).toBe(1)
    })

    it('should remove all listeners when no event specified', () => {
      emitter.on('state:change', vi.fn())
      emitter.on('block:insert', vi.fn())
      emitter.onAny(vi.fn())

      emitter.removeAllListeners()

      expect(emitter.listenerCount('state:change')).toBe(0)
      expect(emitter.listenerCount('block:insert')).toBe(0)
      expect(emitter.wildcardListenerCount()).toBe(0)
    })
  })

  describe('setDebugMode()', () => {
    it('should enable debug logging', async () => {
      const consoleSpy = vi.spyOn(console, 'log').mockImplementation(() => {})

      emitter.setDebugMode(true)
      await emitter.emit('state:change', {} as any)

      expect(consoleSpy).toHaveBeenCalled()

      consoleSpy.mockRestore()
    })

    it('should disable debug logging', async () => {
      const consoleSpy = vi.spyOn(console, 'log').mockImplementation(() => {})

      emitter.setDebugMode(false)
      await emitter.emit('state:change', {} as any)

      expect(consoleSpy).not.toHaveBeenCalled()

      consoleSpy.mockRestore()
    })
  })

  describe('listenerCount()', () => {
    it('should return correct count', () => {
      expect(emitter.listenerCount('state:change')).toBe(0)

      emitter.on('state:change', vi.fn())
      expect(emitter.listenerCount('state:change')).toBe(1)

      emitter.on('state:change', vi.fn())
      expect(emitter.listenerCount('state:change')).toBe(2)
    })
  })

  describe('hasListeners()', () => {
    it('should return false when no listeners', () => {
      expect(emitter.hasListeners('state:change')).toBe(false)
    })

    it('should return true when listeners exist', () => {
      emitter.on('state:change', vi.fn())
      expect(emitter.hasListeners('state:change')).toBe(true)
    })
  })

  describe('memory leaks prevention', () => {
    it('should properly clean up listeners', () => {
      const cleanups: Array<() => void> = []

      // Add many listeners
      for (let i = 0; i < 100; i++) {
        cleanups.push(emitter.on('state:change', vi.fn()))
      }

      expect(emitter.listenerCount('state:change')).toBe(100)

      // Clean up all
      cleanups.forEach((cleanup) => cleanup())

      expect(emitter.listenerCount('state:change')).toBe(0)
    })

    it('should handle cleanup of once() listeners', async () => {
      // Add many once listeners
      for (let i = 0; i < 100; i++) {
        emitter.once('state:change', vi.fn())
      }

      expect(emitter.listenerCount('state:change')).toBe(100)

      // Emit event to trigger auto-cleanup
      await emitter.emit('state:change', {} as any)

      expect(emitter.listenerCount('state:change')).toBe(0)
    })
  })

  describe('edge cases', () => {
    it('should handle listener that throws error', async () => {
      const errorListener = vi.fn().mockImplementation(() => {
        throw new Error('Listener error')
      })
      const normalListener = vi.fn()

      emitter.on('state:change', errorListener)
      emitter.on('state:change', normalListener)

      // Should throw but in real usage would be caught by caller
      await expect(emitter.emit('state:change', {} as any)).rejects.toThrow()

      expect(errorListener).toHaveBeenCalled()
    })

    it('should handle duplicate cleanup calls', () => {
      const listener = vi.fn()
      const cleanup = emitter.on('state:change', listener)

      expect(emitter.listenerCount('state:change')).toBe(1)

      cleanup()
      cleanup() // Second call should be safe

      expect(emitter.listenerCount('state:change')).toBe(0)
    })

    it('should handle async listener that rejects', async () => {
      const rejectListener = vi.fn().mockRejectedValue(new Error('Async error'))

      emitter.on('state:change', rejectListener)

      await expect(emitter.emit('state:change', {} as any)).rejects.toThrow()
    })
  })
})
