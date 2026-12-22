import { describe, expect, test } from 'bun:test'
import { createFailures, RetryAfterMs } from '../js/failures'

describe('createFailures', () => {
    test('falha de rede vence e deixa tentar de novo', () => {
        let now = 0
        const failures = createFailures(() => now)
        failures.set('1', 'rede', true)
        expect(failures.get('1')).toBe('rede')
        now = RetryAfterMs
        expect(failures.get('1')).toBeUndefined()
    })

    test('mensagem excluída continua como falha', () => {
        let now = 0
        const failures = createFailures(() => now)
        failures.set('1', 'excluída')
        now = RetryAfterMs * 100
        expect(failures.get('1')).toBe('excluída')
        failures.clear()
        expect(failures.get('1')).toBeUndefined()
    })
})
