import { describe, expect, test } from 'bun:test'
import {
    classifyError,
    needsFetch,
    pickMessage,
    ReferenceState,
    referenceKey,
    replyReference,
    resolveReference,
} from '../reference'

describe('replyReference', () => {
    test('lê a referência de uma resposta', () =>
        expect(
            replyReference({
                channel_id: '10',
                messageReference: {
                    channel_id: '10',
                    message_id: '20',
                    guild_id: '30',
                },
            }),
        ).toEqual({ channelId: '10', messageId: '20', guildId: '30' }))

    test('usa o canal da mensagem quando a referência não tem canal', () =>
        expect(
            replyReference({
                channel_id: '10',
                messageReference: { message_id: '20' },
            }),
        ).toEqual({ channelId: '10', messageId: '20' }))

    test('ignora encaminhamentos', () =>
        expect(
            replyReference({
                channel_id: '10',
                messageReference: {
                    channel_id: '10',
                    message_id: '20',
                    type: 1,
                },
            }),
        ).toBeUndefined())

    test('ignora mensagens sem referência', () => {
        expect(replyReference({ channel_id: '10' })).toBeUndefined()
        expect(replyReference(undefined)).toBeUndefined()
        expect(
            replyReference({ channel_id: '10', messageReference: null }),
        ).toBeUndefined()
    })
})

describe('referenceKey', () => {
    test('canal e mensagem', () =>
        expect(referenceKey({ channelId: '1', messageId: '2' })).toBe('1:2'))
})

describe('needsFetch', () => {
    test('não carregada ou apagada precisa buscar', () => {
        expect(needsFetch(ReferenceState.NotLoaded)).toBe(true)
        expect(needsFetch(ReferenceState.Deleted)).toBe(true)
    })

    test('carregada ou desconhecida não busca', () => {
        expect(needsFetch(ReferenceState.Loaded)).toBe(false)
        expect(needsFetch(undefined)).toBe(false)
    })
})

describe('pickMessage', () => {
    test('acha a mensagem certa na resposta da API', () =>
        expect(
            pickMessage([{ id: '1' }, { id: '2', content: 'oi' }], '2'),
        ).toEqual({ id: '2', content: 'oi' }))

    test('a API devolveu outra mensagem porque a original sumiu', () =>
        expect(pickMessage([{ id: '3' }], '2')).toBeUndefined())

    test('corpo inválido', () => {
        expect(pickMessage(undefined, '2')).toBeUndefined()
        expect(pickMessage({ id: '2' }, '2')).toBeUndefined()
        expect(pickMessage([null, 'x'], '2')).toBeUndefined()
    })
})

describe('classifyError', () => {
    test('limite de requisições com retry_after em segundos', () =>
        expect(
            classifyError({ status: 429, body: { retry_after: 2.5 } }),
        ).toEqual({ kind: 'limited', retryAfterMs: 2500 }))

    test('limite sem retry_after usa espera padrão', () =>
        expect(classifyError({ status: 429 })).toEqual({
            kind: 'limited',
            retryAfterMs: 5000,
        }))

    test('sem acesso ou não existe', () => {
        expect(classifyError({ status: 403 })).toEqual({ kind: 'missing' })
        expect(classifyError({ status: 404 })).toEqual({ kind: 'missing' })
    })

    test('outros erros', () => {
        expect(classifyError({ status: 500 })).toEqual({ kind: 'failed' })
        expect(classifyError(new Error('rede'))).toEqual({ kind: 'failed' })
    })
})

describe('resolveReference', () => {
    const record = { id: '2' }

    test('mantém a referência já carregada', () => {
        const loaded = { state: ReferenceState.Loaded, message: { id: '9' } }
        expect(resolveReference(loaded, record)).toBe(loaded)
    })

    test('troca a referência não carregada pela mensagem buscada', () =>
        expect(
            resolveReference({ state: ReferenceState.NotLoaded }, record),
        ).toEqual({ state: ReferenceState.Loaded, message: record }))

    test('troca a referência marcada como apagada', () =>
        expect(
            resolveReference({ state: ReferenceState.Deleted }, record),
        ).toEqual({ state: ReferenceState.Loaded, message: record }))

    test('sem mensagem buscada devolve a original', () => {
        const original = { state: ReferenceState.NotLoaded }
        expect(resolveReference(original, undefined)).toBe(original)
    })
})
