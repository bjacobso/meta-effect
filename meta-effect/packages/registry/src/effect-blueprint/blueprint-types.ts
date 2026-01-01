/**
 * Blueprint Types
 *
 * Shared type definitions for the Blueprint meta DSL builder. Defines the spec
 * format users pass to Blueprint.define() and the context passed to compilers.
 *
 * @example
 * ```ts
 * import type { BlueprintSpec, NodeSpec, CompilerContext } from './lib/effect-blueprint/blueprint-types'
 *
 * const spec: BlueprintSpec = {
 *   name: "FormDsl",
 *   version: "1.0.0",
 *   nodes: {
 *     Form: { fields: { id: S.String, title: S.String } },
 *     Field: {
 *       namespace: true,
 *       nodes: {
 *         Text: { fields: { id: S.String, label: S.String } }
 *       }
 *     }
 *   }
 * }
 * ```
 *
 * Copy this file into your project and customize for your needs.
 */

import type * as Schema from "effect/Schema"

/**
 * Node definition spec - describes a single AST node type
 */
export interface NodeSpec {
  /** Schema fields for this node (excluding _tag) */
  readonly fields: Record<string, Schema.Schema.All>
  /** Optional explicit tag (defaults to path, e.g., "Field.Text") */
  readonly tag?: string
}

/**
 * Namespace spec - groups related nodes under a namespace
 */
export interface NamespaceSpec {
  /** Marker to identify this as a namespace, not a node */
  readonly namespace: true
  /** Nested nodes or namespaces */
  readonly nodes: Record<string, NodeSpec | NamespaceSpec>
}

/**
 * Blueprint definition - the spec users pass to Blueprint.define()
 */
export interface BlueprintSpec {
  /** Name of the DSL */
  readonly name: string
  /** Optional version */
  readonly version?: string
  /** Optional description */
  readonly description?: string
  /** Node and namespace definitions */
  readonly nodes: Record<string, NodeSpec | NamespaceSpec>
}

/**
 * Generated node interface - what Blueprint.define() returns for each node
 */
export interface GeneratedNode<T, Fields extends Record<string, Schema.Schema.All>> {
  /** The tag for this node type */
  readonly _tag: string
  /** Effect Schema for this node (for validation/serialization) */
  readonly AST: Schema.Schema<T, T>
  /** The fields schema */
  readonly fields: Fields
  /** Constructor function */
  readonly make: (input: Omit<T, "_tag">) => T
}

/**
 * Compiler context passed to handlers during traversal
 */
export interface CompilerContext<Meta = unknown> {
  /** Path from root to current node (e.g., ["pages", "0", "fields", "1"]) */
  readonly path: ReadonlyArray<string>
  /** Parent node (null at root) */
  readonly parent: unknown | null
  /** User-defined metadata carried through traversal */
  readonly meta: Meta
}

/**
 * Type guard to check if a spec is a namespace
 */
export const isNamespaceSpec = (spec: NodeSpec | NamespaceSpec): spec is NamespaceSpec =>
  "namespace" in spec && spec.namespace === true
