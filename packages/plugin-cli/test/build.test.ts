import { describe, expect, test } from 'bun:test'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { rolldown } from 'rolldown'
import { fileParserPlugin, inlineExternalImports } from '../src/build.ts'

/** Emits the rewritten module, or the input when nothing was rewritten. */
function transform(code: string): string {
	return inlineExternalImports(code, '/plugin/index.tsx') ?? code
}

describe('CLI Build Global Mapping & AST Transformer', () => {
	test('maps imports to the global named by the import map', () => {
		expect(
			transform(
				"import { Design } from '@huecord/discord/design'\nexport default Design\n",
			),
		).toContain('huecord.discord.design.Design')

		// The path is not derived from the module path. `browserify` is `Browserify`.
		expect(
			transform(
				"import { Browserify } from '@huecord/externals/browserify'\nexport default Browserify\n",
			),
		).toContain('huecord.externals.Browserify.Browserify')

		// A hidden module lives under `huecord.hidden`, not under its own namespace.
		expect(
			transform(
				"import { pList } from '@huecord/plugins/_'\nexport default pList\n",
			),
		).toContain('huecord.hidden.plugins.internal.pList')
	})

	test('reads the default export directly when the map says interop is default', () => {
		// The global IS the default export, so no `.default` is appended.
		expect(
			transform(
				"import Page from '@huecord/components/Page'\nexport default Page\n",
			).trim(),
		).toBe('export default huecord.components.Page')

		// The global is a namespace, so a default import must read `.default`.
		expect(
			transform(
				"import patcher from '@huecord/patcher'\nexport default patcher\n",
			).trim(),
		).toBe('export default huecord.patcher.default')
	})

	test('refuses to read a namespace or a name off a default-interop global', () => {
		expect(() =>
			transform("import * as P from '@huecord/components/Page'\nP\n"),
		).toThrow(/has no namespace/)

		expect(() =>
			transform("import { Foo } from '@huecord/components/Page'\nFoo\n"),
		).toThrow(/not readable at runtime/)
	})

	test('erases an import of a types-only module', () => {
		// `@huecord/*/types` modules hold no global. TypeScript erases an import of one that is
		// used in type positions only, so the CLI must accept it with or without the `type` keyword
		// and emit the same code.
		const withKeyword = transform(
			"import type { PluginApi } from '@huecord/plugins/types'\nimport { after } from '@huecord/patcher'\nexport default (api: PluginApi) => after(api, 'x', () => {})\n",
		)

		const withoutKeyword = transform(
			"import { PluginApi } from '@huecord/plugins/types'\nimport { after } from '@huecord/patcher'\nexport default (api: PluginApi) => after(api, 'x', () => {})\n",
		)

		expect(withKeyword.trim()).toBe(
			"export default (api: PluginApi) => huecord.patcher.after(api, 'x', () => {})",
		)
		expect(withoutKeyword).toBe(withKeyword)
	})

	test('maps a bare host package as CommonJS', () => {
		// The default import is the module object itself, not its `.default`.
		expect(
			transform(
				"import React, { useState } from 'react'\nexport default [React, useState]\n",
			).trim(),
		).toBe('export default [huecord.react.React, huecord.react.React.useState]')
	})

	test('inlines destructured symbols from imported objects and erases destructuring statements', () => {
		const output = transform(`
import { Design } from '@huecord/discord/design'

const {
	Stack,
	Text,
} = Design

export default function SettingsComponent() {
	return <Text><Stack /></Text>
}
`)

		expect(output).not.toContain('} = Design')
		expect(output).toContain('<huecord.discord.design.Design.Text>')
		expect(output).toContain('<huecord.discord.design.Design.Stack />')
	})

	test('erases a destructuring statement instead of leaving a fragment of it', () => {
		// The declaration is removed as a whole, and the identifier inside it is
		// rewritten to a long `huecord.*` path. Both edits cover the same text, so
		// applying both leaves the tail of the rewritten path behind as a statement
		// that reads an undeclared global.
		const code = `import { withDependencies } from '@huecord/modules/finders/filters'

const { atLeast } = withDependencies

export default plugin({
	preInit() {
		withDependencies(atLeast(64, []))
	},
})
`
		expect(inlineExternalImports(code, '/plugin/index.ts')).toBe(`



export default plugin({
	preInit() {
		huecord.modules.finders.filters.withDependencies(huecord.modules.finders.filters.withDependencies.atLeast(64, []))
	},
})
`)
	})

	test('erases nested destructuring chains without leaving a fragment', () => {
		const code = `import { Design } from '@huecord/discord/design'

const { Stack, Text } = Design
const { Provider } = Stack

export default plugin({
	start() {
		return [Stack, Text, Provider]
	},
})
`
		expect(inlineExternalImports(code, '/plugin/index.ts')).toBe(`




export default plugin({
	start() {
		return [huecord.discord.design.Design.Stack, huecord.discord.design.Design.Text, huecord.discord.design.Design.Stack.Provider]
	},
})
`)
	})

	test('rewrites a destructuring statement that is only partly import derived', () => {
		// `other` is not import derived, so the statement must survive, but the
		// import derived initializer inside it still needs rewriting.
		const code = `import { Design } from '@huecord/discord/design'

const { Stack } = Design, other = compute()

export default plugin({ start() { return [Stack, other] } })
`
		expect(inlineExternalImports(code, '/plugin/index.ts')).toBe(`

const { Stack } = huecord.discord.design.Design, other = compute()

export default plugin({ start() { return [huecord.discord.design.Design.Stack, other] } })
`)
	})
})

describe('CLI Build File Parser', () => {
	test('bundles a JSON import as a default export object', async () => {
		const dir = mkdtempSync(join(tmpdir(), 'huecord-cli-json-'))
		writeFileSync(join(dir, 'data.json'), '{\r\n\t"id": "a.b"\r\n}\r\n')
		writeFileSync(
			join(dir, 'index.js'),
			"import data from './data.json' with { type: 'json' }\nexport const id = data.id\n",
		)
		const bundle = await rolldown({
			input: join(dir, 'index.js'),
			plugins: [fileParserPlugin],
		})
		const { output } = await bundle.generate({ format: 'esm' })
		expect(output[0].code).toContain('"a.b"')
	})
})
