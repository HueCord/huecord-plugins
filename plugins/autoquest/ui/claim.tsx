import {
    AlertActionCreators,
    ToastActionCreators,
} from '@huecord/discord/actions'
import { Design } from '@huecord/discord/design'
import { Clipboard } from '@huecord/externals/react-native-clipboard'
import type { Controller } from '../controller'
import type { Quest } from '../quests'

const { AlertActionButton, AlertModal } = Design

const PlatformNames: Record<number, string> = {
    0: 'Todas as plataformas',
    1: 'Xbox',
    2: 'PlayStation',
    3: 'Nintendo Switch',
    4: 'PC',
}

const platformName = (platform: number) =>
    PlatformNames[platform] ?? `Plataforma ${platform}`

function choosePlatform(quest: Quest) {
    if (quest.platforms.length < 2)
        return Promise.resolve<number | null>(quest.platforms[0] ?? 0)

    return new Promise<number | null>(resolve => {
        AlertActionCreators.openAlert(
            'huecord.autoquest.platform',
            <AlertModal
                title="Onde você quer o prêmio?"
                content={`Escolha a plataforma do prêmio de ${quest.name}. Depois de resgatar não dá para trocar.`}
                actions={
                    <>
                        {quest.platforms.map(platform => (
                            <AlertActionButton
                                key={platform}
                                variant="primary"
                                text={platformName(platform)}
                                onPress={() => resolve(platform)}
                            />
                        ))}
                        <AlertActionButton
                            variant="secondary"
                            text="Cancelar"
                            onPress={() => resolve(null)}
                        />
                    </>
                }
            />,
        )
    })
}

function showCode(quest: Quest, code: string) {
    AlertActionCreators.openAlert(
        'huecord.autoquest.code',
        <AlertModal
            title="Seu código"
            content={`${quest.reward.text}\n\n${code}\n\nO código também fica em Missões, no Discord.`}
            actions={
                <>
                    <AlertActionButton
                        variant="primary"
                        text="Copiar código"
                        onPress={() => {
                            Clipboard.setString(code)
                            ToastActionCreators.open('AUTOQUEST_CODE', {
                                text: 'Código copiado',
                            })
                        }}
                    />
                    <AlertActionButton variant="secondary" text="Fechar" />
                </>
            }
        />,
    )
}

export async function claimQuest(controller: Controller, quest: Quest) {
    const platform = await choosePlatform(quest)
    if (platform === null) return
    const result = await controller.claim(quest.id, platform)
    if (result.ok && result.code) showCode(quest, result.code)
}
