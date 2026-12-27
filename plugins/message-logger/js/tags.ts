import type { Edit, Log } from './history'

export interface ContentNode {
    type?: string
    content?: unknown
    items?: ContentNode[][]
}

export const Markers = {
    historyStart: '\uE0A0',
    historyEnd: '\uE0A1',
    mentionStart: '\uE0A5',
    mentionSeparator: '\uE0A6',
    mentionEnd: '\uE0A7',
    tagStart: '\uE0A8',
    tagSeparator: '\uE0A9',
    tagEnd: '\uE0AA',
} as const

export const TagColors = {
    deleted: 0xffda373c | 0,
    edited: 0xff3b6be0 | 0,
    before: 0xff6d6f78 | 0,
} as const

export const text = (content: string): ContentNode => ({
    type: 'text',
    content,
})

const tag = (label: string, color: number, styled: boolean) =>
    text(
        styled
            ? `${Markers.tagStart}${color}${Markers.tagSeparator}${label}${Markers.tagEnd} `
            : `[${label}] `,
    )

const faded = (nodes: ContentNode[], styled: boolean) =>
    styled
        ? [text(Markers.historyStart), ...nodes, text(Markers.historyEnd)]
        : nodes

export function withTags(
    content: ContentNode[],
    log: Pick<Log, 'edits' | 'deleted' | 'highlighted'>,
    render: (edit: Edit) => ContentNode[],
    styled: boolean,
): ContentNode[] {
    const previous = log.edits.flatMap(edit => [
        tag('Antes', TagColors.before, styled),
        ...faded(render(edit), styled),
        text('\n'),
    ])
    return [
        ...previous,
        ...(log.deleted && log.highlighted
            ? [tag('Apagada', TagColors.deleted, styled)]
            : []),
        ...(log.edits.length ? [tag('Editada', TagColors.edited, styled)] : []),
        ...content,
    ]
}
