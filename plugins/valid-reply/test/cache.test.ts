import { describe, expect, test } from 'bun:test'
import { createChannelVersions, createRecordCache } from '../cache'

describe('createRecordCache', () => {
    test('guarda e devolve', () => {
        const cache = createRecordCache<string>(3)
        cache.set('a', '1')
        expect(cache.get('a')).toBe('1')
        expect(cache.get('b')).toBeUndefined()
    })

    test('remove o mais antigo quando enche', () => {
        const cache = createRecordCache<string>(2)
        cache.set('a', '1')
        cache.set('b', '2')
        cache.get('a')
        cache.set('c', '3')

        expect(cache.get('a')).toBe('1')
        expect(cache.get('b')).toBeUndefined()
        expect(cache.get('c')).toBe('3')
    })

    test('avisa quem saiu por falta de espaço', () => {
        const evicted: string[] = []
        const cache = createRecordCache<string>(1, key => evicted.push(key))
        cache.set('a', '1')
        cache.set('b', '2')
        cache.delete('b')
        expect(evicted).toEqual(['a'])
    })

    test('apaga e limpa', () => {
        const cache = createRecordCache<string>(5)
        cache.set('a', '1')
        cache.set('b', '2')
        expect(cache.delete('a')).toBe(true)
        expect(cache.delete('a')).toBe(false)
        cache.clear()
        expect(cache.get('b')).toBeUndefined()
        expect(cache.size()).toBe(0)
    })
})

describe('createChannelVersions', () => {
    test('sem mudança devolve o mesmo valor', () => {
        const versions = createChannelVersions()
        const ids = new Set(['1'])
        expect(versions.wrap('c', ids)).toBe(ids)
    })

    test('depois de uma mudança devolve uma cópia estável', () => {
        const versions = createChannelVersions()
        const ids = new Set(['1'])
        versions.bump('c')

        const first = versions.wrap('c', ids)
        expect(first).not.toBe(ids)
        expect([...(first as Set<string>)]).toEqual(['1'])
        expect(versions.wrap('c', ids)).toBe(first)
    })

    test('nova mudança gera nova cópia', () => {
        const versions = createChannelVersions()
        const ids = new Set(['1'])
        versions.bump('c')
        const first = versions.wrap('c', ids)
        versions.bump('c')
        expect(versions.wrap('c', ids)).not.toBe(first)
    })

    test('valor novo do Discord gera nova cópia', () => {
        const versions = createChannelVersions()
        versions.bump('c')
        const first = versions.wrap('c', new Set(['1']))
        const next = new Set(['1', '2'])
        const second = versions.wrap('c', next)
        expect(second).not.toBe(first)
        expect([...(second as Set<string>)]).toEqual(['1', '2'])
    })

    test('copia listas e mantém outros valores', () => {
        const versions = createChannelVersions()
        versions.bump('c')
        const list = ['1']
        const copied = versions.wrap('c', list)
        expect(copied).not.toBe(list)
        expect(copied).toEqual(['1'])
        expect(versions.wrap('c', undefined)).toBeUndefined()
    })

    test('limpar volta ao normal', () => {
        const versions = createChannelVersions()
        const ids = new Set(['1'])
        versions.bump('c')
        versions.clear()
        expect(versions.wrap('c', ids)).toBe(ids)
    })
})
