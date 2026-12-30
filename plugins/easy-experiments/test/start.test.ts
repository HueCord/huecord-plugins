import { expect, test } from 'bun:test'
import { loadWithHost } from '../../action-sheet-patcher/test/host'

const patched: unknown[] = []

const host: Record<string, object> = {}

host['@huecord/modules/finders'] = { getModules: () => () => {} }
host['@huecord/modules/finders/filters'] = { withProps() {} }
host['react-native'] = { Platform: { OS: 'android' } }
host['./settings'] = { default: () => null }
host['./experiments/account-switcher'] = {
    patchAccounts: (notifications: boolean) => patched.push(notifications),
    unpatchAccounts() {},
}

const { default: options } = await loadWithHost(
    `${import.meta.dir}/../js/index.ts`,
    host,
)

test('espera as configurações salvas antes de ligar a troca de contas', async () => {
    const target = { api: { unscoped: {} as any } }
    const started = options.start({
        cleanup() {},
        decorate: (decorator: (plugin: unknown) => void) => decorator(target),
        jsonStorage: {
            cache: undefined,
            get: async () => ({ accountSwitcher: false }),
            subscribe: () => () => {},
        },
    })
    expect(target.api.unscoped.experiments).toBeDefined()
    await started
    expect(patched).toEqual([])
})
