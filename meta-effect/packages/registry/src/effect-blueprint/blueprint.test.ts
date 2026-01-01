import { describe, expect } from "vitest"
import { it } from "@effect/vitest"
import { Effect, Schema as S } from "effect"
import { Blueprint } from "./blueprint-define.js"
import { createNode } from "./blueprint-node.js"
import { createMatcher, createFolder } from "./blueprint-match.js"
import { createCompiler, childContext, withMeta } from "./blueprint-compiler.js"
import type { CompilerContext } from "./blueprint-types.js"

describe("effect-blueprint", () => {
  describe("createNode", () => {
    it("should create a node with _tag, AST, and make", () => {
      const Task = createNode("Task", {
        id: S.String,
        name: S.String
      })

      expect(Task._tag).toBe("Task")
      expect(Task.AST).toBeDefined()
      expect(Task.make).toBeDefined()
      expect(typeof Task.make).toBe("function")
    })

    it("should create valid node instances with make()", () => {
      const Task = createNode("Task", {
        id: S.String,
        name: S.String
      })

      const task = Task.make({ id: "1", name: "Build" })

      expect(task._tag).toBe("Task")
      expect(task.id).toBe("1")
      expect(task.name).toBe("Build")
    })

    it("should work with optional fields", () => {
      const Task = createNode("Task", {
        id: S.String,
        name: S.String,
        priority: S.optional(S.Number)
      })

      const task1 = Task.make({ id: "1", name: "Build" })
      const task2 = Task.make({ id: "2", name: "Test", priority: 5 })

      expect(task1.priority).toBeUndefined()
      expect(task2.priority).toBe(5)
    })
  })

  describe("Blueprint.define", () => {
    it("should create a DSL with metadata", () => {
      const Workflow = Blueprint.define({
        name: "WorkflowDsl",
        version: "1.0.0",
        description: "A workflow DSL",
        nodes: {
          Task: { fields: { id: S.String, name: S.String } }
        }
      })

      expect(Workflow._name).toBe("WorkflowDsl")
      expect(Workflow._version).toBe("1.0.0")
      expect(Workflow._description).toBe("A workflow DSL")
      expect(Workflow._spec).toBeDefined()
    })

    it("should create nodes with make() constructor", () => {
      const Workflow = Blueprint.define({
        name: "WorkflowDsl",
        nodes: {
          Task: { fields: { id: S.String, name: S.String } }
        }
      })

      const task = Workflow.Task.make({ id: "1", name: "Build" })

      expect(task._tag).toBe("Task")
      expect(task.id).toBe("1")
      expect(task.name).toBe("Build")
    })

    it("should support nested namespaces", () => {
      const Form = Blueprint.define({
        name: "FormDsl",
        nodes: {
          Form: { fields: { id: S.String, title: S.String } },
          Field: {
            namespace: true,
            nodes: {
              Text: { fields: { id: S.String, label: S.String } },
              Number: { fields: { id: S.String, label: S.String, min: S.optional(S.Number) } }
            }
          }
        }
      })

      const form = Form.Form.make({ id: "signup", title: "Sign Up" })
      const textField = Form.Field.Text.make({ id: "name", label: "Name" })
      const numberField = Form.Field.Number.make({ id: "age", label: "Age", min: 0 })

      expect(form._tag).toBe("Form")
      expect(textField._tag).toBe("Field.Text")
      expect(numberField._tag).toBe("Field.Number")
      expect(numberField.min).toBe(0)
    })

    it("should support custom tags", () => {
      const Dsl = Blueprint.define({
        name: "CustomDsl",
        nodes: {
          MyNode: { tag: "custom_tag", fields: { value: S.String } }
        }
      })

      const node = Dsl.MyNode.make({ value: "test" })

      expect(node._tag).toBe("custom_tag")
    })

    it("should support deeply nested namespaces", () => {
      const Dsl = Blueprint.define({
        name: "DeepDsl",
        nodes: {
          Level1: {
            namespace: true,
            nodes: {
              Level2: {
                namespace: true,
                nodes: {
                  Leaf: { fields: { value: S.String } }
                }
              }
            }
          }
        }
      })

      const leaf = Dsl.Level1.Level2.Leaf.make({ value: "deep" })

      expect(leaf._tag).toBe("Level1.Level2.Leaf")
      expect(leaf.value).toBe("deep")
    })
  })

  describe("createMatcher", () => {
    it("should match nodes by _tag", () => {
      type AST = { _tag: "Task"; name: string } | { _tag: "Gate"; condition: string }

      const match = createMatcher<AST>()({
        Task: (t) => `Task: ${t.name}`,
        Gate: (g) => `Gate: ${g.condition}`
      })

      expect(match({ _tag: "Task", name: "Build" })).toBe("Task: Build")
      expect(match({ _tag: "Gate", condition: "ready" })).toBe("Gate: ready")
    })

    it("should work with Blueprint-defined nodes", () => {
      const Workflow = Blueprint.define({
        name: "Workflow",
        nodes: {
          Task: { fields: { name: S.String } },
          Gate: { fields: { condition: S.String } }
        }
      })

      type AST =
        | ReturnType<typeof Workflow.Task.make>
        | ReturnType<typeof Workflow.Gate.make>

      const describe = createMatcher<AST>()({
        Task: (t) => `Task: ${t.name}`,
        Gate: (g) => `Gate: ${g.condition}`
      })

      const task = Workflow.Task.make({ name: "Build" })
      const gate = Workflow.Gate.make({ condition: "tests passed" })

      expect(describe(task)).toBe("Task: Build")
      expect(describe(gate)).toBe("Gate: tests passed")
    })

    it("should throw for unknown tags", () => {
      type AST = { _tag: "Known"; value: string }

      const match = createMatcher<AST>()({
        Known: (n) => n.value
      })

      expect(() => match({ _tag: "Unknown" as "Known", value: "test" })).toThrow()
    })
  })

  describe("createFolder", () => {
    it("should fold over an array of nodes", () => {
      type AST = { _tag: "Add"; value: number } | { _tag: "Multiply"; value: number }

      const fold = createFolder<AST>()({
        Add: (n, acc) => acc + n.value,
        Multiply: (n, acc) => acc * n.value
      })

      const nodes: AST[] = [
        { _tag: "Add", value: 5 },
        { _tag: "Multiply", value: 2 },
        { _tag: "Add", value: 3 }
      ]

      expect(fold(nodes, 0)).toBe(13) // (0 + 5) * 2 + 3 = 13
    })

    it("should use default handler for unhandled tags", () => {
      type AST = { _tag: "A"; value: number } | { _tag: "B"; value: number }

      const fold = createFolder<AST>()(
        { A: (n, acc) => acc + n.value },
        (_node, acc) => acc // Default: no-op
      )

      const nodes: AST[] = [
        { _tag: "A", value: 5 },
        { _tag: "B", value: 10 }, // Uses default
        { _tag: "A", value: 3 }
      ]

      expect(fold(nodes, 0)).toBe(8) // 0 + 5 + 3 = 8
    })
  })

  describe("createCompiler", () => {
    it.effect("should compile nodes to target format", () =>
      Effect.gen(function* () {
        type AST = { _tag: "Task"; name: string } | { _tag: "Gate"; condition: string }

        const compiler = createCompiler<AST, string>()({
          Task: (t) => Effect.succeed(`<task>${t.name}</task>`),
          Gate: (g) => Effect.succeed(`<gate>${g.condition}</gate>`)
        })

        const taskResult = yield* compiler.compile({ _tag: "Task", name: "Build" })
        const gateResult = yield* compiler.compile({ _tag: "Gate", condition: "ready" })

        expect(taskResult).toBe("<task>Build</task>")
        expect(gateResult).toBe("<gate>ready</gate>")
      })
    )

    it.effect("should provide context to handlers", () =>
      Effect.gen(function* () {
        type AST = { _tag: "Node"; id: string }

        const compiler = createCompiler<AST, string>()({
          Node: (n, ctx) => Effect.succeed(`path: ${ctx.path.join("/")} | id: ${n.id}`)
        })

        const ctx: CompilerContext = { path: ["root", "child"], parent: null, meta: {} }
        const result = yield* compiler.compile({ _tag: "Node", id: "test" }, ctx)

        expect(result).toBe("path: root/child | id: test")
      })
    )

    it.effect("should fail for unknown tags", () =>
      Effect.gen(function* () {
        type AST = { _tag: "Known"; value: string }

        const compiler = createCompiler<AST, string>()({
          Known: (n) => Effect.succeed(n.value)
        })

        const result = yield* Effect.exit(
          compiler.compile({ _tag: "Unknown" as "Known", value: "test" })
        )

        expect(result._tag).toBe("Failure")
      })
    )

    it.effect("should work with recursive compilation", () =>
      Effect.gen(function* () {
        type AST =
          | { _tag: "Container"; children: AST[] }
          | { _tag: "Leaf"; value: string }

        const compiler = createCompiler<AST, string>()({
          Container: (n, ctx) => Effect.gen(function* () {
            const childResults = yield* Effect.forEach(n.children, (child, i) =>
              compiler.compile(child, childContext(ctx!, String(i), n))
            )
            return `[${childResults.join(", ")}]`
          }),
          Leaf: (n) => Effect.succeed(n.value)
        })

        const ast: AST = {
          _tag: "Container",
          children: [
            { _tag: "Leaf", value: "a" },
            { _tag: "Leaf", value: "b" }
          ]
        }

        const result = yield* compiler.compile(ast)
        expect(result).toBe("[a, b]")
      })
    )
  })

  describe("childContext", () => {
    it("should append key to path", () => {
      const parent: CompilerContext = { path: ["root"], parent: null, meta: {} }
      const child = childContext(parent, "items", { _tag: "Parent" })

      expect(child.path).toEqual(["root", "items"])
    })

    it("should set parent reference", () => {
      const parentNode = { _tag: "Parent", id: "p1" }
      const parent: CompilerContext = { path: [], parent: null, meta: {} }
      const child = childContext(parent, "child", parentNode)

      expect(child.parent).toBe(parentNode)
    })

    it("should preserve meta", () => {
      const parent: CompilerContext<{ locale: string }> = {
        path: [],
        parent: null,
        meta: { locale: "en-US" }
      }
      const child = childContext(parent, "child", null)

      expect(child.meta).toEqual({ locale: "en-US" })
    })
  })

  describe("withMeta", () => {
    it("should update meta while preserving other context", () => {
      const ctx: CompilerContext<{ count: number }> = {
        path: ["root"],
        parent: { _tag: "Parent" },
        meta: { count: 5 }
      }

      const updated = withMeta(ctx, (m) => ({ count: m.count + 1, extra: "new" }))

      expect(updated.path).toEqual(["root"])
      expect(updated.parent).toEqual({ _tag: "Parent" })
      expect(updated.meta).toEqual({ count: 6, extra: "new" })
    })
  })

  describe("integration: Form DSL example", () => {
    it.effect("should define and compile a complete form", () =>
      Effect.gen(function* () {
        // Define the DSL
        const Form = Blueprint.define({
          name: "FormDsl",
          version: "1.0.0",
          nodes: {
            Form: { fields: { id: S.String, title: S.String } },
            Page: { fields: { title: S.String } },
            Field: {
              namespace: true,
              nodes: {
                Text: { fields: { id: S.String, label: S.String, required: S.optional(S.Boolean) } },
                Select: { fields: { id: S.String, label: S.String, options: S.Array(S.String) } }
              }
            }
          }
        })

        // Create a form
        const myForm = Form.Form.make({ id: "signup", title: "Sign Up" })
        const namePage = Form.Page.make({ title: "Name" })
        const nameField = Form.Field.Text.make({ id: "name", label: "Full Name", required: true })
        const countryField = Form.Field.Select.make({
          id: "country",
          label: "Country",
          options: ["US", "UK", "CA"]
        })

        // Verify structure
        expect(myForm._tag).toBe("Form")
        expect(namePage._tag).toBe("Page")
        expect(nameField._tag).toBe("Field.Text")
        expect(countryField._tag).toBe("Field.Select")

        // Define a compiler
        type FormAST =
          | ReturnType<typeof Form.Form.make>
          | ReturnType<typeof Form.Page.make>
          | ReturnType<typeof Form.Field.Text.make>
          | ReturnType<typeof Form.Field.Select.make>

        const jsonCompiler = createCompiler<FormAST, object>()({
          Form: (f) => Effect.succeed({ type: "form", id: f.id, title: f.title }),
          Page: (p) => Effect.succeed({ type: "page", title: p.title }),
          "Field.Text": (f) => Effect.succeed({
            type: "text",
            id: f.id,
            label: f.label,
            required: f.required ?? false
          }),
          "Field.Select": (f) => Effect.succeed({
            type: "select",
            id: f.id,
            label: f.label,
            options: f.options
          })
        })

        // Compile
        const formJson = yield* jsonCompiler.compile(myForm)
        const fieldJson = yield* jsonCompiler.compile(nameField)

        expect(formJson).toEqual({ type: "form", id: "signup", title: "Sign Up" })
        expect(fieldJson).toEqual({ type: "text", id: "name", label: "Full Name", required: true })
      })
    )
  })
})
