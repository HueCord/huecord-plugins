import { AlertActionCreators } from '@huecord/discord/actions'
import { Design } from '@huecord/discord/design'
import { useEffect } from 'react'

const { AlertActionButton, AlertModal } = Design

function ConfirmAlert({
    title,
    body,
    action,
    onClose,
}: {
    title: string
    body: string
    action: string
    onClose: (confirmed: boolean) => void
}) {
    useEffect(() => () => onClose(false), [onClose])

    return (
        <AlertModal
            title={title}
            content={body}
            actions={
                <>
                    <AlertActionButton
                        variant="destructive"
                        text={action}
                        onPress={() => onClose(true)}
                    />
                    <AlertActionButton
                        variant="secondary"
                        text="Cancelar"
                        onPress={() => onClose(false)}
                    />
                </>
            }
        />
    )
}

export function confirm(title: string, body: string, action: string) {
    return new Promise<boolean>(resolve => {
        let settled = false
        const close = (confirmed: boolean) => {
            if (settled) return
            settled = true
            resolve(confirmed)
        }
        AlertActionCreators.openAlert(
            'huecord.server-inspire.confirm',
            <ConfirmAlert
                title={title}
                body={body}
                action={action}
                onClose={close}
            />,
        )
    })
}
