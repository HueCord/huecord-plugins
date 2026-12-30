import patcher, { patchActionSheet } from './patches'

export default plugin({
    start({ unscoped, cleanup, plugin }) {
        patchActionSheet(cleanup, error => plugin.reportError(error))

        unscoped.ActionSheetPatcher = patcher
    },

    stop({ unscoped }) {
        Reflect.deleteProperty(unscoped, 'ActionSheetPatcher')
    },
})
