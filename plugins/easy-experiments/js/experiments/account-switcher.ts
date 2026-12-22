import { getStore } from '@huecord/discord/flux'
import { getModules } from '@huecord/modules/finders'
import { withProps } from '@huecord/modules/finders/filters'
import { after } from '@huecord/patcher'

const patches: (() => void)[] = []
let multiAccountStore: object | undefined
let multiAccounts: any

export function patchAccounts(notifications: boolean) {
    const stopModules = getModules(
        withProps('getCanUseMultiAccountMobile'),
        exports => {
            multiAccounts = exports
            patches.push(
                after(multiAccounts, 'getCanUseMultiAccountMobile', () => true),
            )
        },
    )

    patches.push(stopModules)

    if (!notifications) return
    const stopStore = getStore('MultiAccountStore', store => {
        multiAccountStore = store
        Object.defineProperty(store, 'canUseMultiAccountNotifications', {
            get: () => true,
            configurable: true,
        })
    })
    patches.push(stopStore)
}

export function unpatchAccounts() {
    for (const unpatch of patches.splice(0)) unpatch()
    if (multiAccountStore) {
        Reflect.deleteProperty(
            multiAccountStore,
            'canUseMultiAccountNotifications',
        )
        multiAccountStore = undefined
    }
}
