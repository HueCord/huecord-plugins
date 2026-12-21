import { AlertActionCreators } from '@huecord/discord/actions'
import { Design } from '@huecord/discord/design'

const { AlertActionButton, AlertModal } = Design

export const ExperimentalWarning =
    'As missões de PC e console são experimentais. Para fazer as de PC, o AutoQuest se passa pelo Discord do computador, e o Discord pode desconectar sua conta, limitar sua conta ou suspender as missões dela. As de console só contam jogando de verdade no Xbox ou no PlayStation. Use por sua conta e risco.'

export function confirmExperimental() {
    return new Promise<boolean>(resolve => {
        AlertActionCreators.openAlert(
            'huecord.autoquest.experimental',
            <AlertModal
                title="Opção experimental"
                content={ExperimentalWarning}
                actions={
                    <>
                        <AlertActionButton
                            variant="destructive"
                            text="Ativar mesmo assim"
                            onPress={() => resolve(true)}
                        />
                        <AlertActionButton
                            variant="secondary"
                            text="Cancelar"
                            onPress={() => resolve(false)}
                        />
                    </>
                }
            />,
        )
    })
}
