import { describe, expect, test } from 'bun:test'
import { createCaptcha, reportOpening } from '../captcha'

const body = {
    captcha_key: ['captcha-required'],
    captcha_service: 'hcaptcha',
    captcha_sitekey: 'site',
    captcha_session_id: 'sessao',
    captcha_rqdata: 'dados',
    captcha_rqtoken: 'rq',
}

function setup({
    ready = true,
    host = true,
    hiddenMs = 60_000,
    visibleMs = 60_000,
} = {}) {
    const captcha = createCaptcha({ ready: () => ready, hiddenMs, visibleMs })
    const retries: Record<string, string>[] = []
    const cancels: unknown[] = []
    const main = Symbol('main')
    const removeHost = host ? captcha.addHost(main) : () => {}
    const handle = (change = {}) =>
        captcha.handle(
            { ...body, ...change },
            headers => retries.push(headers),
            error => cancels.push(error),
        )
    return { captcha, retries, cancels, handle, main, removeHost }
}

describe('captcha em segundo plano', () => {
    test('começa escondido e reenvia com a resposta do hCaptcha', () => {
        const { captcha, retries, cancels, handle } = setup()
        expect(handle()).toBe(true)
        expect(captcha.current()).toMatchObject({
            sitekey: 'site',
            rqdata: 'dados',
            visible: false,
        })
        captcha.message('resposta')
        expect(retries).toEqual([
            {
                'X-Captcha-Key': 'resposta',
                'X-Captcha-Rqtoken': 'rq',
                'X-Captcha-Session-Id': 'sessao',
            },
        ])
        expect(cancels).toEqual([])
        expect(captcha.current()).toBeNull()
    })

    test('aparece só quando o desafio abre', () => {
        const { captcha, retries, handle } = setup()
        handle()
        captcha.message('open')
        expect(captcha.current()?.visible).toBe(true)
        expect(retries).toEqual([])
        captcha.message('resposta')
        expect(retries).toHaveLength(1)
        expect(captcha.current()).toBeNull()
    })

    test('fechar o desafio cancela a coleta', () => {
        const { captcha, retries, cancels, handle } = setup()
        handle()
        captcha.message('open')
        captcha.message('cancel')
        expect(cancels).toHaveLength(1)
        expect(retries).toEqual([])
    })

    test.each(['error', 'expired', 'cancel'])(
        'se falhar escondido (%s), volta para a tela do Discord',
        reason => {
            const { captcha, retries, cancels, handle } = setup()
            handle()
            captcha.message(reason)
            expect(retries).toEqual([{}])
            expect(cancels).toEqual([])
        },
    )

    test('sem resposta a tempo volta para a tela do Discord', async () => {
        const { retries, handle } = setup({ hiddenMs: 5 })
        handle()
        await Bun.sleep(20)
        expect(retries).toEqual([{}])
    })

    test('desafio aberto e esquecido é cancelado', async () => {
        const { captcha, retries, cancels, handle } = setup({
            hiddenMs: 5,
            visibleMs: 30,
        })
        handle()
        captcha.reveal()
        await Bun.sleep(15)
        expect(captcha.current()?.visible).toBe(true)
        await Bun.sleep(40)
        expect(cancels).toHaveLength(1)
        expect(retries).toEqual([])
    })

    test('não assume quando não consegue mostrar o captcha', () => {
        expect(setup({ ready: false }).handle()).toBe(false)
        expect(setup({ host: false }).handle()).toBe(false)
        const { handle } = setup()
        expect(handle({ captcha_service: 'recaptcha' })).toBe(false)
        expect(handle({ captcha_sitekey: undefined })).toBe(false)
    })

    test('cuida de um captcha por vez', () => {
        const { handle } = setup()
        expect(handle()).toBe(true)
        expect(handle()).toBe(false)
    })

    test('ignora mensagens depois de terminar', () => {
        const { captcha, retries, handle } = setup()
        handle()
        captcha.message('resposta')
        captcha.message('outra')
        captcha.dismiss()
        expect(retries).toHaveLength(1)
    })

    test('só a primeira camada desenha, e a falta dela devolve ao Discord', () => {
        const { captcha, retries, handle, main, removeHost } = setup()
        const removeOther = captcha.addHost(Symbol('outra'))
        expect(captcha.mainHost()).toBe(main)
        handle()
        removeOther()
        expect(retries).toEqual([])
        removeHost()
        expect(retries).toEqual([{}])
    })
})

describe('reportOpening', () => {
    test('faz a página avisar quando o desafio abre', () => {
        const html = reportOpening(
            'var onOpen = function() { console.log("challenge opened"); };',
        )
        expect(html).toContain('ReactNativeWebView.postMessage("open")')
    })

    test('avisa quando a página do Discord mudou', () =>
        expect(reportOpening('<html></html>')).toBeNull())
})
