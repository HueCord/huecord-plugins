import { AlertActionCreators } from '@huecord/discord/actions'
import { Design } from '@huecord/discord/design'

const { AlertActionButton, AlertModal } = Design

export const RiskText =
    'O Badgeify avisa ao Discord que você jogou jogos que não jogou, se passando pelo Discord do computador. Isso é contra as regras do Discord, que pode limitar ou suspender sua conta e tirar as badges.'

export function confirmStart(summary: string, onConfirm: () => void) {
    AlertActionCreators.openAlert(
        'huecord.badgeify.confirm',
        <AlertModal
            title="Usar por sua conta e risco?"
            content={`${RiskText}\n\n${summary}`}
            actions={
                <>
                    <AlertActionButton
                        variant="destructive"
                        text="Entendi, começar"
                        onPress={onConfirm}
                    />
                    <AlertActionButton variant="secondary" text="Cancelar" />
                </>
            }
        />,
    )
}
