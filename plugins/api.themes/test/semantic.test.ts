import { describe, expect, test } from 'bun:test'
import { defaultSemanticColors } from '../js/semantic'

describe('defaultSemanticColors', () => {
    test('resolve cada cor em cada modo e ignora as que faltam', () =>
        expect(
            defaultSemanticColors(
                ['A', 'B'],
                ['dark', 'light'],
                (base, name) =>
                    name === 'B' && base === 'light'
                        ? undefined
                        : `${base}-${name}`,
            ),
        ).toEqual({
            dark: { A: 'dark-A', B: 'dark-B' },
            light: { A: 'light-A' },
        }))

    test('ignora valores que não são cor', () =>
        expect(defaultSemanticColors(['A'], ['dark'], () => '')).toEqual({
            dark: {},
        }))
})
