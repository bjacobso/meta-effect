/**
 * Blueprint Define
 *
 * Main entry point for defining DSLs. Transforms a BlueprintSpec into a fully-typed
 * namespace with node constructors (Form.Page.make), schemas (Form.Page.AST), and metadata.
 *
 * @example
 * ```ts
 * import { Blueprint } from './lib/effect-blueprint/blueprint-define'
 * import * as S from 'effect/Schema'
 *
 * const Form = Blueprint.define({
 *   name: "FormDsl",
 *   version: "1.0.0",
 *   nodes: {
 *     Form: { fields: { id: S.String, title: S.String } },
 *     Page: { fields: { title: S.String } },
 *     Field: {
 *       namespace: true,
 *       nodes: {
 *         Text: { fields: { id: S.String, label: S.String } },
 *         Date: { fields: { id: S.String, label: S.String } }
 *       }
 *     }
 *   }
 * })
 *
 * // Node-first API
 * const form = Form.Form.make({ id: "signup", title: "Sign Up" })
 * const textField = Form.Field.Text.make({ id: "name", label: "Name" })
 *
 * // Access metadata
 * console.log(Form._name) // "FormDsl"
 * ```
 *
 * Copy this file into your project and customize for your needs.
 */

import type { BlueprintSpec, NodeSpec, NamespaceSpec, GeneratedNode } from "./blueprint-types.js"
import { isNamespaceSpec } from "./blueprint-types.js"
import { createNode } from "./blueprint-node.js"
import type * as Schema from "effect/Schema"

/**
 * Recursively builds namespaces from the spec
 */
const buildNamespace = (
  nodes: Record<string, NodeSpec | NamespaceSpec>,
  pathPrefix: string
): Record<string, unknown> => {
  const result: Record<string, unknown> = {}

  for (const [name, spec] of Object.entries(nodes)) {
    const path = pathPrefix ? `${pathPrefix}.${name}` : name

    if (isNamespaceSpec(spec)) {
      // Nested namespace - recurse
      result[name] = buildNamespace(spec.nodes, path)
    } else {
      // Node definition - create node with tag
      const tag = spec.tag ?? path
      result[name] = createNode(tag, spec.fields)
    }
  }

  return result
}

/**
 * Type helper for the generated DSL namespace
 */
export type DefinedBlueprint<Spec extends BlueprintSpec> = {
  readonly _name: Spec["name"]
  readonly _version: Spec["version"]
  readonly _description: Spec["description"]
  readonly _spec: Spec
} & GeneratedNamespace<Spec["nodes"]>

/**
 * Recursive type for generated namespaces
 */
type GeneratedNamespace<Nodes extends Record<string, NodeSpec | NamespaceSpec>> = {
  readonly [K in keyof Nodes]: Nodes[K] extends NamespaceSpec
    ? GeneratedNamespace<Nodes[K]["nodes"]>
    : Nodes[K] extends NodeSpec
      ? GeneratedNode<
          { readonly _tag: string } & { readonly [F in keyof Nodes[K]["fields"]]: Schema.Schema.Type<Nodes[K]["fields"][F]> },
          Nodes[K]["fields"]
        >
      : never
}

/**
 * Define a new DSL from a BlueprintSpec
 */
const define = <const Spec extends BlueprintSpec>(
  spec: Spec
): DefinedBlueprint<Spec> => {
  const namespace = buildNamespace(spec.nodes, "")

  return Object.assign(namespace, {
    _name: spec.name,
    _version: spec.version,
    _description: spec.description,
    _spec: spec
  }) as DefinedBlueprint<Spec>
}

/**
 * Blueprint namespace - the main export
 */
export const Blueprint = { define } as const
