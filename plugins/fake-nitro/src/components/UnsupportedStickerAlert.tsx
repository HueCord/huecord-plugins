import { AlertActionCreators } from '@huecord/discord/actions'
import { Design } from '@huecord/discord/design'

const { AlertActionButton, AlertModal } = Design

function UnsupportedStickerAlert() {
    return (
        <AlertModal
            title="Figurinha não suportada"
            content="O Nitro falso não suporta este formato de figurinha."
            actions={<AlertActionButton variant="primary" text="Entendi" />}
        />
    )
}

export function promptUnsupportedStickerAlert() {
    AlertActionCreators.openAlert(
        'palmdevs.fake-nitro.unsupported-sticker',
        <UnsupportedStickerAlert />,
    )
}
