import { Design } from '@huecord/discord/design'
import { reloadApp } from '@huecord/modules/native/app'
import { useReloadNeeded } from '../utils/reload'

const { Button } = Design

export default function ReloadButton() {
    if (!useReloadNeeded()) return null

    return (
        <Button
            onPress={reloadApp}
            text="Recarregar para aplicar as alterações"
            variant="primary"
        />
    )
}
