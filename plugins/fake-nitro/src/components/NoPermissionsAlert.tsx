import { AlertActionCreators } from '@huecord/discord/actions'
import { Design } from '@huecord/discord/design'
import { useEffect } from 'react'

const { AlertActionButton, AlertModal } = Design

function NoPermissionsAlert({ onClose }: { onClose: (val: boolean) => void }) {
    useEffect(() => () => onClose(false), [onClose])

    return (
        <AlertModal
            title="Continuar sem o Nitro falso?"
            content={`Você está tentando enviar ou editar uma mensagem com um emoji ou figurinha falsos, mas não tem permissão para inserir links.\nEles vão aparecer como estão. Tem certeza de que quer continuar?`}
            actions={
                <>
                    <AlertActionButton
                        variant="destructive"
                        text="Enviar mesmo assim"
                        onPress={() => {
                            onClose(true)
                        }}
                    />
                    <AlertActionButton
                        variant="secondary"
                        text="Cancelar"
                        onPress={() => {
                            onClose(false)
                        }}
                    />
                </>
            }
        />
    )
}

export function promptNoPermissionsContinueAnyway() {
    return new Promise<boolean>(res =>
        AlertActionCreators.openAlert(
            'palmdevs.fake-nitro.no-permissions',
            <NoPermissionsAlert onClose={res} />,
        ),
    )
}
