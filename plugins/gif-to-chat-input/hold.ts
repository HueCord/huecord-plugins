export interface ChatInput {
    insertText(text: string, start: number | null, addSpace: boolean): void
}

export interface HoldDeps {
    inputFor(channelId: string): ChatInput | undefined
    report(message: string): void
    later(run: () => void): void
}

export function createHold({ inputFor, report, later }: HoldDeps) {
    const insert = (channelId: string, content: string) => {
        try {
            const input = inputFor(channelId)
            if (input) input.insertText(content, null, true)
            else
                report(
                    'Não foi possível encontrar a caixa de mensagem. O GIF não foi enviado.',
                )
        } catch (error) {
            report(
                `Não foi possível pôr o GIF na caixa de mensagem: ${error instanceof Error ? error.message : String(error)}`,
            )
        }
    }

    return (channelId: string, content: string | undefined) => {
        if (content) later(() => insert(channelId, content))
        return Promise.resolve()
    }
}
