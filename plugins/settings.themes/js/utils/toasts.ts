import { ToastActionCreators } from '@huecord/discord/actions'

export function showErrorToast(e: unknown) {
    ToastActionCreators.open('HUECORD_THEMES_ERROR', {
        text: e instanceof Error ? e.message : String(e),
        variant: 'critical',
    })
}
