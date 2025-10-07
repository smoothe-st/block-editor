/**
 * CommandRegistry manages editor commands
 * Provides type-safe command registration and execution
 */

import type { CommandDefinition } from '../types/index.js'

/**
 * CommandRegistry manages command registration and execution
 *
 * @example
 * ```typescript
 * const registry = new CommandRegistry()
 *
 * // Register a command
 * registry.register({
 *   name: 'insertBlock',
 *   handler: (editor, type, attributes) => {
 *     // ... implementation
 *     return true
 *   },
 *   description: 'Insert a new block',
 *   keybinding: 'Ctrl+Enter'
 * })
 *
 * // Execute a command
 * const success = registry.execute('insertBlock', editor, 'paragraph', {})
 *
 * // Check if command exists
 * if (registry.hasCommand('undo')) {
 *   registry.execute('undo', editor)
 * }
 * ```
 *
 * @public
 */
export class CommandRegistry {
  private commands: Map<string, CommandDefinition>
  private keybindings: Map<string, string> // key -> command name

  constructor() {
    this.commands = new Map()
    this.keybindings = new Map()
  }

  /**
   * Register a command
   *
   * @param command - Command definition
   */
  public register(command: CommandDefinition): void {
    if (this.commands.has(command.name)) {
      console.warn(`Command ${command.name} is being overwritten`)
    }

    this.commands.set(command.name, command)

    // Register keybinding if provided
    if (command.keybinding) {
      this.registerKeybinding(command.keybinding, command.name)
    }
  }

  /**
   * Unregister a command
   *
   * @param name - Command name
   * @returns True if command was removed
   */
  public unregister(name: string): boolean {
    const command = this.commands.get(name)
    if (!command) {
      return false
    }

    // Remove keybinding
    if (command.keybinding) {
      this.keybindings.delete(this.normalizeKeybinding(command.keybinding))
    }

    return this.commands.delete(name)
  }

  /**
   * Execute a command
   *
   * @param name - Command name
   * @param editor - Editor instance
   * @param args - Command arguments
   * @returns Result of command execution
   */
  public execute(
    name: string,
    editor: unknown,
    ...args: unknown[]
  ): boolean | Promise<boolean> {
    const command = this.commands.get(name)
    if (!command) {
      console.warn(`Command ${name} not found`)
      return false
    }

    // Check if command is available
    if (command.when && !command.when(editor)) {
      return false
    }

    try {
      return command.handler(editor, ...args)
    } catch (error) {
      console.error(`Error executing command ${name}:`, error)
      return false
    }
  }

  /**
   * Get command by keybinding
   *
   * @param keybinding - Keybinding string (e.g., "Ctrl+Z")
   * @returns Command definition or null
   */
  public getCommandByKeybinding(keybinding: string): CommandDefinition | null {
    const commandName = this.keybindings.get(
      this.normalizeKeybinding(keybinding)
    )
    if (!commandName) {
      return null
    }

    return this.commands.get(commandName) ?? null
  }

  /**
   * Get command name by keybinding
   *
   * @param keybinding - Keybinding string (e.g., "Ctrl+Z")
   * @returns Command name or undefined
   */
  public getCommandByKey(keybinding: string): string | undefined {
    return this.keybindings.get(this.normalizeKeybinding(keybinding))
  }

  /**
   * Get all registered commands
   *
   * @returns Array of command definitions
   */
  public getAllCommands(): CommandDefinition[] {
    return Array.from(this.commands.values())
  }

  /**
   * Check if a command is registered
   *
   * @param name - Command name
   * @returns True if command exists
   */
  public hasCommand(name: string): boolean {
    return this.commands.has(name)
  }

  /**
   * Get a command by name
   *
   * @param name - Command name
   * @returns Command definition or undefined
   */
  public getCommand(name: string): CommandDefinition | undefined {
    return this.commands.get(name)
  }

  /**
   * Get all keybindings
   *
   * @returns Map of normalized keybindings to command names
   */
  public getAllKeybindings(): ReadonlyMap<string, string> {
    return this.keybindings
  }

  /**
   * Register a keybinding for a command
   */
  private registerKeybinding(keybinding: string, commandName: string): void {
    const normalized = this.normalizeKeybinding(keybinding)

    if (this.keybindings.has(normalized)) {
      const existing = this.keybindings.get(normalized)
      console.warn(
        `Keybinding ${keybinding} is being overwritten (was: ${existing}, now: ${commandName})`
      )
    }

    this.keybindings.set(normalized, commandName)
  }

  /**
   * Normalize a keybinding string
   * Converts to lowercase and sorts modifier keys alphabetically
   *
   * @param keybinding - Raw keybinding string
   * @returns Normalized keybinding
   *
   * @example
   * ```typescript
   * normalizeKeybinding('Ctrl+Shift+Z') // -> 'ctrl+shift+z'
   * normalizeKeybinding('Z+Ctrl') // -> 'ctrl+z'
   * ```
   */
  private normalizeKeybinding(keybinding: string): string {
    return keybinding
      .toLowerCase()
      .split('+')
      .map((part) => part.trim())
      .sort()
      .join('+')
  }
}
