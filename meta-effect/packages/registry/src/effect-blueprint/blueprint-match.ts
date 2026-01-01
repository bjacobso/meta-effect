/**
 * Blueprint Match
 *
 * Pattern matching helpers for Blueprint DSL nodes. Provides type-safe matching
 * over tagged union AST nodes with exhaustiveness checking.
 *
 * @example
 * ```ts
 * import { createMatcher, createFolder } from './lib/effect-blueprint/blueprint-match'
 * import { Blueprint } from './lib/effect-blueprint/blueprint-define'
 * import * as S from 'effect/Schema'
 *
 * const Form = Blueprint.define({
 *   name: "FormDsl",
 *   nodes: {
 *     Form: { fields: { id: S.String, title: S.String } },
 *     Page: { fields: { title: S.String } }
 *   }
 * })
 *
 * type FormAST = typeof Form.Form.AST.Type | typeof Form.Page.AST.Type
 *
 * const describe = createMatcher<FormAST>()({
 *   Form: (f) => `Form: ${f.title}`,
 *   Page: (p) => `Page: ${p.title}`
 * })
 *
 * const form = Form.Form.make({ id: "1", title: "Signup" })
 * console.log(describe(form)) // "Form: Signup"
 * ```
 *
 * Copy this file into your project and customize for your needs.
 */

/**
 * Type for pattern matching handlers
 */
type MatchHandlers<AST extends { _tag: string }, R> = {
  [K in AST["_tag"]]: (node: Extract<AST, { _tag: K }>) => R
}

/**
 * Creates a pattern matcher for AST nodes
 *
 * @returns A function that takes handlers and returns a matcher
 */
export const createMatcher = <AST extends { _tag: string }>() =>
  <R>(handlers: MatchHandlers<AST, R>) =>
    (node: AST): R => {
      const handler = handlers[node._tag as AST["_tag"]]
      if (!handler) {
        throw new Error(`No handler for tag: ${node._tag}`)
      }
      return handler(node as Extract<AST, { _tag: typeof node._tag }>)
    }

/**
 * Type for folder handlers (accumulator-based)
 */
type FoldHandlers<AST extends { _tag: string }, Acc> = {
  [K in AST["_tag"]]?: (node: Extract<AST, { _tag: K }>, acc: Acc) => Acc
}

/**
 * Creates a folder for reducing over AST nodes
 *
 * @returns A function that takes handlers and returns a folder
 */
export const createFolder = <AST extends { _tag: string }>() =>
  <Acc>(
    handlers: FoldHandlers<AST, Acc>,
    defaultHandler?: (node: AST, acc: Acc) => Acc
  ) =>
    (nodes: ReadonlyArray<AST>, initial: Acc): Acc => {
      let acc = initial
      for (const node of nodes) {
        const handler = handlers[node._tag as AST["_tag"]]
        if (handler) {
          acc = handler(node as Extract<AST, { _tag: typeof node._tag }>, acc)
        } else if (defaultHandler) {
          acc = defaultHandler(node, acc)
        }
      }
      return acc
    }

/**
 * Type helper to extract all tag types from a union
 */
export type TagsOf<AST extends { _tag: string }> = AST["_tag"]
