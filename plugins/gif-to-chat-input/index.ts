import { getModules } from '@huecord/modules/finders'
import { withProps } from '@huecord/modules/finders/filters'
import { instead } from '@huecord/patcher'
import { createHold } from './hold'
import type { ChatInput } from './hold'

interface ChatInputs {
    getBestActiveInputForChannelId(channelId: string): ChatInput | undefined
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
        let inputs: ChatInputs | undefined

        const hold = createHold({
            inputFor: channelId =>
                inputs?.getBestActiveInputForChannelId(channelId),
            report: message => plugin.reportError(message),
            later: run => void setTimeout(run, 0),
        })

        cleanup(
            getModules(
                withProps<ChatInputs>('getBestActiveInputForChannelId'),
                module => {
                    inputs = module
                },
            ),
            getModules(
                withProps<MessageActions>('sendMessage', 'receiveMessage'),
                messages => {
                    cleanup(
                        instead(
                            messages,
                            'sendMessage',
                            function (args, original) {
                                const [channelId, message, , options] = args
                                return options?.location === 'gif_reply'
                                    ? hold(channelId, message?.content)
                                    : Reflect.apply(original, this, args)
                            },
                        ),
                    )
                },
            ),
        )
    },
})
