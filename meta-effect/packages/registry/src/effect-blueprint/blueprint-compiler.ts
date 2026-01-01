/**
 * Blueprint Compiler
 *
 * Scaffolding for building compilers/interpreters with typed traversal context.
 * Provides parent references, path tracking, and user-defined metadata.
 *
 * @example
 * ```ts
 * import { createCompiler, childContext } from './lib/effect-blueprint/blueprint-compiler'
 * import { Blueprint } from './lib/effect-blueprint/blueprint-define'
 * import * as Effect from 'effect/Effect'
 * import * as S from 'effect/Schema'
 *
 * const Form = Blueprint.define({
 *   name: "FormDsl",
 *   nodes: {
 *     Form: { fields: { id: S.String, pages: S.Array(S.Unknown) } },
 *     Page: { fields: { title: S.String } }
 *   }
 * })
 *
 * type FormAST = typeof Form.Form.AST.Type | typeof Form.Page.AST.Type
 *
 * const htmlCompiler = createCompiler<FormAST, string>()({
 *   Form: (form, ctx) => Effect.gen(function*() {
 *     return `<form id="${form.id}">...</form>`
 *   }),
 *   Page: (page, ctx) => Effect.succeed(`<section>${page.title}</section>`)
 * })
 *
 * const result = yield* htmlCompiler.compile(myForm)
 * ```
 *
 * Copy this file into your project and customize for your needs.
 */

import * as Effect from "effect/Effect"
import type { CompilerContext } from "./blueprint-types.js"
import { CompilerError } from "../effect-compilers/compiler-service.js"

/**
 * Type for compiler handlers
 */
type CompilerHandlers<AST extends { _tag: string }, Target, Meta> = {
  [K in AST["_tag"]]: (
    node: Extract<AST, { _tag: K }>,
    ctx: CompilerContext<Meta>
  ) => Effect.Effect<Target, CompilerError>
}

/**
 * Compiler interface
 */
export interface BlueprintCompiler<AST, Target, Meta = unknown> {
  readonly compile: (
    source: AST,
    ctx?: CompilerContext<Meta>
  ) => Effect.Effect<Target, CompilerError>
}

/**
 * Creates a compiler from handlers
 */
export const createCompiler = <AST extends { _tag: string }, Target, Meta = unknown>() =>
  (handlers: CompilerHandlers<AST, Target, Meta>): BlueprintCompiler<AST, Target, Meta> => ({
    compile: (source, ctx) =>
      Effect.gen(function*() {
        const context: CompilerContext<Meta> = ctx ?? {
          path: [],
          parent: null,
          meta: {} as Meta
        }

        const handler = handlers[source._tag as AST["_tag"]]
        if (!handler) {
          return yield* Effect.fail(
            new CompilerError({
              phase: "compilation",
              message: `No handler for tag: ${source._tag}`,
              source
            })
          )
        }

        return yield* handler(
          source as Extract<AST, { _tag: typeof source._tag }>,
          context
        )
      })
  })

/**
 * Helper to build child context for recursive traversal
 */
export const childContext = <Meta>(
  parent: CompilerContext<Meta>,
  key: string,
  node: unknown
): CompilerContext<Meta> => ({
  path: [...parent.path, key],
  parent: node,
  meta: parent.meta
})

/**
 * Helper to update context metadata
 */
export const withMeta = <Meta, NewMeta>(
  ctx: CompilerContext<Meta>,
  update: (meta: Meta) => NewMeta
): CompilerContext<NewMeta> => ({
  path: ctx.path,
  parent: ctx.parent,
  meta: update(ctx.meta)
})
