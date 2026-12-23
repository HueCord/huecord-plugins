import { describe, expect, test } from 'bun:test'
import { estimateProgress, percentText, remainingText } from '../estimate'
import type { ProgressSample } from '../estimate'

const sample = (change: Partial<ProgressSample> = {}): ProgressSample => ({
    progress: 100,
    target: 900,
    syncedAt: 1_000_000,
    moving: true,
    kind: 'video',
    ...change,
})

const after = (seconds: number) => 1_000_000 + seconds * 1000

describe('estimateProgress', () => {
    test('sobe um segundo por segundo enquanto a resposta não chega', () => {
        expect(estimateProgress(sample(), after(0))).toBe(100)
        expect(estimateProgress(sample(), after(7))).toBe(107)
    })

    test('para de subir se o Discord demora demais', () => {
        expect(estimateProgress(sample(), after(500))).toBe(120)
        expect(estimateProgress(sample({ kind: 'desktop' }), after(500))).toBe(
            145,
        )
        expect(estimateProgress(sample({ kind: 'console' }), after(500))).toBe(
            200,
        )
    })

    test('fica no valor real quando o progresso parou', () => {
        expect(estimateProgress(sample({ moving: false }), after(60))).toBe(100)
    })

    test('não chega a 100% antes da confirmação', () => {
        const value = estimateProgress(sample({ progress: 895 }), after(20))
        expect(percentText(value, 900)).toBe('99%')
        expect(
            percentText(
                estimateProgress(sample({ progress: 900 }), after(0)),
                900,
            ),
        ).toBe('99%')
    })

    test('ignora relógio atrasado', () => {
        expect(estimateProgress(sample(), after(-30))).toBe(100)
    })
})

test('percentText e remainingText', () => {
    expect(percentText(450, 900)).toBe('50%')
    expect(percentText(39.6, 900)).toBe('4%')
    expect(percentText(458.9, 900)).toBe('50%')
    expect(percentText(5, 0)).toBe('100%')
    expect(remainingText(400, 900)).toBe('faltam 8min 20s')
    expect(remainingText(895, 900)).toBe('faltam 5s')
})
