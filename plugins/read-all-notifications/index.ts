import { markAllAsRead } from './unread'

interface SidebarApi {
    addButton(button: {
        id: string
        icon: string
        label: string
        order?: number
        onPress(): void
    }): () => void
}

export default plugin({
    start(api) {
        const { sidebar } = api as unknown as { sidebar: SidebarApi }
        api.cleanup(
            sidebar.addButton({
                id: 'read-all-notifications',
                icon: 'ChatCheckIcon',
                label: 'Marcar tudo como lido',
                order: 0,
                onPress: markAllAsRead,
            }),
        )
    },
})
