/**
 * Tests for CommandRegistry
 */

import { describe, it, expect, beforeEach, vi } from 'vitest'
import { CommandRegistry } from './CommandRegistry.js'
import type { CommandDefinition } from '../types/index.js'

describe('CommandRegistry', () => {
  let registry: CommandRegistry

  beforeEach(() => {
    registry = new CommandRegistry()
  })

  describe('register', () => {
    it('should register a command', () => {
      const command: CommandDefinition = {
        name: 'test',
        description: 'Test command',
        handler: vi.fn(() => true),
      }

      registry.register(command)
      expect(registry.has('test')).toBe(true)
    })

    it('should register command with keyboard shortcut', () => {
      const command: CommandDefinition = {
        name: 'test',
        description: 'Test command',
        handler: vi.fn(() => true),
        keybinding: 'Ctrl+T',
      }

      registry.register(command)
      expect(registry.getCommandByKey('ctrl+t')).toBe('test')
    })

    it('should normalize keyboard shortcuts', () => {
      const command: CommandDefinition = {
        name: 'test',
        description: 'Test command',
        handler: vi.fn(() => true),
        keybinding: 'CTRL+SHIFT+T',
      }

      registry.register(command)
      expect(registry.getCommandByKey('ctrl+shift+t')).toBe('test')
    })

    it('should throw error when registering duplicate command', () => {
      const command: CommandDefinition = {
        name: 'test',
        description: 'Test command',
        handler: vi.fn(() => true),
      }

      registry.register(command)
      expect(() => registry.register(command)).toThrow(
        'Command "test" is already registered'
      )
    })

    it('should throw error when keybinding is already taken', () => {
      const command1: CommandDefinition = {
        name: 'test1',
        description: 'Test command 1',
        handler: vi.fn(() => true),
        keybinding: 'Ctrl+T',
      }

      const command2: CommandDefinition = {
        name: 'test2',
        description: 'Test command 2',
        handler: vi.fn(() => true),
        keybinding: 'Ctrl+T',
      }

      registry.register(command1)
      expect(() => registry.register(command2)).toThrow(
        'Keybinding "ctrl+t" is already registered to command "test1"'
      )
    })
  })

  describe('unregister', () => {
    it('should unregister a command', () => {
      const command: CommandDefinition = {
        name: 'test',
        description: 'Test command',
        handler: vi.fn(() => true),
      }

      registry.register(command)
      expect(registry.has('test')).toBe(true)

      registry.unregister('test')
      expect(registry.has('test')).toBe(false)
    })

    it('should remove keybinding when unregistering', () => {
      const command: CommandDefinition = {
        name: 'test',
        description: 'Test command',
        handler: vi.fn(() => true),
        keybinding: 'Ctrl+T',
      }

      registry.register(command)
      expect(registry.getCommandByKey('ctrl+t')).toBe('test')

      registry.unregister('test')
      expect(registry.getCommandByKey('ctrl+t')).toBeUndefined()
    })

    it('should not throw when unregistering non-existent command', () => {
      expect(() => registry.unregister('nonexistent')).not.toThrow()
    })
  })

  describe('execute', () => {
    it('should execute a command', () => {
      const handler = vi.fn(() => true)
      const command: CommandDefinition = {
        name: 'test',
        description: 'Test command',
        handler,
      }

      registry.register(command)
      const editor = {}
      registry.execute('test', editor)

      expect(handler).toHaveBeenCalledWith(editor)
    })

    it('should pass arguments to command handler', () => {
      const handler = vi.fn(() => true)
      const command: CommandDefinition = {
        name: 'test',
        description: 'Test command',
        handler,
      }

      registry.register(command)
      const editor = {}
      registry.execute('test', editor, 'arg1', 'arg2', 123)

      expect(handler).toHaveBeenCalledWith(editor, 'arg1', 'arg2', 123)
    })

    it('should return false for non-existent command', () => {
      const editor = {}
      const result = registry.execute('nonexistent', editor)
      expect(result).toBe(false)
    })

    it('should return handler result', () => {
      const handler = vi.fn(() => true)
      const command: CommandDefinition = {
        name: 'test',
        description: 'Test command',
        handler,
      }

      registry.register(command)
      const editor = {}
      const result = registry.execute('test', editor)

      expect(result).toBe(true)
    })

    it('should not execute when "when" condition is false', () => {
      const handler = vi.fn(() => true)
      const command: CommandDefinition = {
        name: 'test',
        description: 'Test command',
        handler,
        when: () => false,
      }

      registry.register(command)
      const editor = {}
      const result = registry.execute('test', editor)

      expect(handler).not.toHaveBeenCalled()
      expect(result).toBe(false)
    })

    it('should execute when "when" condition is true', () => {
      const handler = vi.fn(() => true)
      const command: CommandDefinition = {
        name: 'test',
        description: 'Test command',
        handler,
        when: () => true,
      }

      registry.register(command)
      const editor = {}
      const result = registry.execute('test', editor)

      expect(handler).toHaveBeenCalledWith(editor)
      expect(result).toBe(true)
    })

    it('should handle async commands', async () => {
      const handler = vi.fn(async () => {
        await new Promise((resolve) => setTimeout(resolve, 10))
        return true
      })
      const command: CommandDefinition = {
        name: 'test',
        description: 'Test command',
        handler,
      }

      registry.register(command)
      const editor = {}
      const result = await registry.execute('test', editor)

      expect(handler).toHaveBeenCalledWith(editor)
      expect(result).toBe(true)
    })
  })

  describe('executeByKey', () => {
    it('should execute command by keyboard shortcut', () => {
      const handler = vi.fn(() => true)
      const command: CommandDefinition = {
        name: 'test',
        description: 'Test command',
        handler,
        keybinding: 'Ctrl+T',
      }

      registry.register(command)
      const editor = {}
      const result = registry.executeByKey('ctrl+t', editor)

      expect(handler).toHaveBeenCalledWith(editor)
      expect(result).toBe(true)
    })

    it('should return false for non-existent keybinding', () => {
      const editor = {}
      const result = registry.executeByKey('ctrl+x', editor)
      expect(result).toBe(false)
    })

    it('should pass arguments through executeByKey', () => {
      const handler = vi.fn(() => true)
      const command: CommandDefinition = {
        name: 'test',
        description: 'Test command',
        handler,
        keybinding: 'Ctrl+T',
      }

      registry.register(command)
      const editor = {}
      registry.executeByKey('ctrl+t', editor, 'arg1', 'arg2')

      expect(handler).toHaveBeenCalledWith(editor, 'arg1', 'arg2')
    })
  })

  describe('has', () => {
    it('should return true for registered command', () => {
      const command: CommandDefinition = {
        name: 'test',
        description: 'Test command',
        handler: vi.fn(() => true),
      }

      registry.register(command)
      expect(registry.has('test')).toBe(true)
    })

    it('should return false for non-registered command', () => {
      expect(registry.has('nonexistent')).toBe(false)
    })
  })

  describe('getCommand', () => {
    it('should return command definition', () => {
      const command: CommandDefinition = {
        name: 'test',
        description: 'Test command',
        handler: vi.fn(() => true),
      }

      registry.register(command)
      const retrieved = registry.getCommand('test')

      expect(retrieved).toBe(command)
    })

    it('should return undefined for non-existent command', () => {
      expect(registry.getCommand('nonexistent')).toBeUndefined()
    })
  })

  describe('getCommandByKey', () => {
    it('should return command name for keybinding', () => {
      const command: CommandDefinition = {
        name: 'test',
        description: 'Test command',
        handler: vi.fn(() => true),
        keybinding: 'Ctrl+T',
      }

      registry.register(command)
      expect(registry.getCommandByKey('ctrl+t')).toBe('test')
    })

    it('should return undefined for non-existent keybinding', () => {
      expect(registry.getCommandByKey('ctrl+x')).toBeUndefined()
    })

    it('should normalize keybinding before lookup', () => {
      const command: CommandDefinition = {
        name: 'test',
        description: 'Test command',
        handler: vi.fn(() => true),
        keybinding: 'ctrl+t',
      }

      registry.register(command)
      expect(registry.getCommandByKey('CTRL+T')).toBe('test')
      expect(registry.getCommandByKey('Ctrl+T')).toBe('test')
    })
  })

  describe('getAllCommands', () => {
    it('should return all registered commands', () => {
      const command1: CommandDefinition = {
        name: 'test1',
        description: 'Test command 1',
        handler: vi.fn(() => true),
      }

      const command2: CommandDefinition = {
        name: 'test2',
        description: 'Test command 2',
        handler: vi.fn(() => true),
      }

      registry.register(command1)
      registry.register(command2)

      const all = registry.getAllCommands()
      expect(all).toHaveLength(2)
      expect(all).toContainEqual(command1)
      expect(all).toContainEqual(command2)
    })

    it('should return empty array when no commands registered', () => {
      expect(registry.getAllCommands()).toHaveLength(0)
    })
  })

  describe('clear', () => {
    it('should clear all registered commands', () => {
      const command1: CommandDefinition = {
        name: 'test1',
        description: 'Test command 1',
        handler: vi.fn(() => true),
        keybinding: 'Ctrl+1',
      }

      const command2: CommandDefinition = {
        name: 'test2',
        description: 'Test command 2',
        handler: vi.fn(() => true),
        keybinding: 'Ctrl+2',
      }

      registry.register(command1)
      registry.register(command2)

      registry.clear()

      expect(registry.has('test1')).toBe(false)
      expect(registry.has('test2')).toBe(false)
      expect(registry.getCommandByKey('ctrl+1')).toBeUndefined()
      expect(registry.getCommandByKey('ctrl+2')).toBeUndefined()
      expect(registry.getAllCommands()).toHaveLength(0)
    })
  })

  describe('keyboard shortcut normalization', () => {
    it('should normalize case', () => {
      const command: CommandDefinition = {
        name: 'test',
        description: 'Test command',
        handler: vi.fn(() => true),
        keybinding: 'CTRL+SHIFT+ALT+T',
      }

      registry.register(command)
      expect(registry.getCommandByKey('ctrl+shift+alt+t')).toBe('test')
    })

    it('should normalize modifier order', () => {
      const command: CommandDefinition = {
        name: 'test',
        description: 'Test command',
        handler: vi.fn(() => true),
        keybinding: 'T+Shift+Ctrl+Alt',
      }

      registry.register(command)
      // After normalization: ctrl+alt+shift+t
      expect(registry.getCommandByKey('ctrl+alt+shift+t')).toBe('test')
    })

    it('should handle different separator styles', () => {
      const command: CommandDefinition = {
        name: 'test',
        description: 'Test command',
        handler: vi.fn(() => true),
        keybinding: 'Ctrl + T',
      }

      registry.register(command)
      expect(registry.getCommandByKey('ctrl+t')).toBe('test')
    })
  })
})
