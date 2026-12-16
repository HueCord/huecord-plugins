import { getStore } from '@huecord/discord/flux'
import { getModules } from '@huecord/modules/finders'
import { withProps } from '@huecord/modules/finders/filters'
import { after } from '@huecord/patcher'

const patches: (() => void)[] = []
let multiAccountStore: object | undefined
let multiAccounts: any

export function patchAccounts() {
    getModules(withProps('getCanUseMultiAccountMobile'), exports => {
        multiAccounts = exports
        patches.push(
            after(multiAccounts, 'getCanUseMultiAccountMobile', () => true),
        )
    })

    getStore('MultiAccountStore', store => {
        multiAccountStore = store
        Object.defineProperty(store, 'canUseMultiAccountNotifications', {
            get: () => true,
            configurable: true,
        })
    })
}

export function unpatchAccounts() {
    for (const unpatch of patches) unpatch()
    if (multiAccountStore) {
        ;(
            multiAccountStore as Record<string, unknown>
        ).canUseMultiAccountNotifications = undefined
    }
}
