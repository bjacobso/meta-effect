/**
 * Blueprint Node
 *
 * Creates schema-validated node types with ergonomic .make() constructors.
 * Each node gets a tagged struct schema (AST) and a type-safe constructor.
 *
 * @example
 * ```ts
 * import { createNode } from './lib/effect-blueprint/blueprint-node'
 * import * as S from 'effect/Schema'
 *
 * const Task = createNode("Task", {
 *   id: S.String,
 *   name: S.String,
 *   priority: S.optional(S.Number)
 * })
 *
 * // Use the constructor
 * const task = Task.make({ id: "1", name: "Build feature" })
 * // { _tag: "Task", id: "1", name: "Build feature" }
 *
 * // Validate with schema
 * const parsed = S.decodeSync(Task.AST)(task)
 * ```
 *
 * Copy this file into your project and customize for your needs.
 */

import * as Schema from "effect/Schema"
import type { GeneratedNode } from "./blueprint-types.js"

/**
 * Creates a node with a tagged struct schema and .make() constructor
 *
 * @param tag - The discriminator tag (e.g., "Task", "Field.Text")
 * @param fields - Schema fields for this node
 * @returns GeneratedNode with .make(), .AST, and ._tag
 */
export const createNode = <
  Tag extends string,
  Fields extends Record<string, Schema.Schema.All>
>(
  tag: Tag,
  fields: Fields
): GeneratedNode<
  Schema.Schema.Type<ReturnType<typeof Schema.TaggedStruct<Tag, Fields>>>,
  Fields
> => {
  // Create the tagged struct schema
  const schema = Schema.TaggedStruct(tag, fields)

  // Type for the node
  type NodeType = Schema.Schema.Type<typeof schema>

  return {
    _tag: tag,
    fields,
    AST: schema as unknown as Schema.Schema<NodeType, NodeType>,
    make: (input: Omit<NodeType, "_tag">): NodeType => ({
      _tag: tag,
      ...input
    }) as unknown as NodeType
  }
}

/**
 * Type helper to extract the node type from a GeneratedNode
 */
export type NodeType<N extends GeneratedNode<unknown, Record<string, Schema.Schema.All>>> =
  N extends GeneratedNode<infer T, Record<string, Schema.Schema.All>> ? T : never
