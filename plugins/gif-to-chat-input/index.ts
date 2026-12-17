import { getModules } from '@huecord/modules/finders'
import { withProps } from '@huecord/modules/finders/filters'
import { instead } from '@huecord/patcher'

interface ChatInputs {
    getBestActiveInputForChannelId(
        channelId: string,
    ): { insertText(text: string): void } | undefined
}

interface MessageActions {
    sendMessage(
        channelId: string,
        message: { content: string },
        clearDraft: boolean,
        options?: { location?: string },
    ): unknown
    receiveMessage: unknown
}

export default plugin({
    start({ cleanup, plugin }) {
        cleanup(
            getModules(
                withProps<ChatInputs>('getBestActiveInputForChannelId'),
                inputs => {
                    cleanup(
                        getModules(
                            withProps<MessageActions>(
                                'sendMessage',
                                'receiveMessage',
                            ),
                            messages => {
                                cleanup(
                                    instead(
                                        messages,
                                        'sendMessage',
                                        function (args, original) {
                                            const [
                                                channelId,
                                                message,
                                                ,
                                                options,
                                            ] = args
                                            if (
                                                options?.location !==
                                                'gif_reply'
                                            )
                                                return Reflect.apply(
                                                    original,
                                                    this,
                                                    args,
                                                )

                                            const input =
                                                inputs.getBestActiveInputForChannelId(
                                                    channelId,
                                                )
                                            if (!input) {
                                                plugin.reportError(
                                                    'Não foi possível encontrar a caixa de mensagem. O GIF não foi enviado.',
                                                )
                                                return
                                            }
                                            input.insertText(message.content)
                                        },
                                    ),
                                )
                            },
                        ),
                    )
                },
            ),
        )
    },
})
