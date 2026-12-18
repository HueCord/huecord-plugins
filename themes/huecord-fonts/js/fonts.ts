export type FontRole = 'sans' | 'mono'

export interface FontFile {
    path: string
    weight?: number
    italic?: boolean
    axes?: Record<string, number>
    range?: [number, number]
}

export interface FontEntry {
    id: string
    name: string
    description: string
    role: FontRole
    files: FontFile[]
}

const Dir = 'assets/fonts'

const variable = (
    name: string,
    range: [number, number],
    extra: Omit<FontFile, 'path' | 'range'> = {},
): FontFile => ({ path: `${Dir}/${name}.ttf`, range, ...extra })

const statics = (
    family: string,
    styles: Record<string, number>,
    italic = false,
): FontFile[] =>
    Object.entries(styles).map(([style, weight]) => ({
        path: `${Dir}/${family}-${style}.ttf`,
        weight,
        ...(italic ? { italic } : {}),
    }))

export const Fonts: FontEntry[] = [
    {
        id: 'inter',
        name: 'Inter',
        description:
            'Feita para telas, com letras claras que continuam legíveis mesmo em tamanhos pequenos.',
        role: 'sans',
        files: [variable('Inter', [400, 800])],
    },
    {
        id: 'roboto-flex',
        name: 'Roboto Flex',
        description:
            'A Roboto do Android em versão variável, com todos os pesos e itálico num arquivo só.',
        role: 'sans',
        files: [
            variable('RobotoFlex', [400, 800]),
            variable('RobotoFlex', [400, 800], {
                italic: true,
                axes: { slnt: -10 },
            }),
        ],
    },
    {
        id: 'open-sans',
        name: 'Open Sans',
        description:
            'Neutra e muito legível, uma das fontes mais usadas da internet.',
        role: 'sans',
        files: [variable('OpenSans', [400, 800])],
    },
    {
        id: 'montserrat',
        name: 'Montserrat',
        description:
            'Larga e marcante, inspirada nas placas antigas do bairro Montserrat, em Buenos Aires.',
        role: 'sans',
        files: [variable('Montserrat', [100, 900])],
    },
    {
        id: 'poppins',
        name: 'Poppins',
        description:
            'Geométrica e moderna, com letras bem redondas. Tem itálico de verdade.',
        role: 'sans',
        files: [
            ...statics('Poppins', {
                Regular: 400,
                Medium: 500,
                SemiBold: 600,
                Bold: 700,
                ExtraBold: 800,
            }),
            ...statics(
                'Poppins',
                {
                    Italic: 400,
                    MediumItalic: 500,
                    SemiBoldItalic: 600,
                    BoldItalic: 700,
                    ExtraBoldItalic: 800,
                },
                true,
            ),
        ],
    },
    {
        id: 'lato',
        name: 'Lato',
        description:
            'Clássica e acolhedora, com curvas suaves. Tem regular, negrito e itálico.',
        role: 'sans',
        files: [
            ...statics('Lato', { Regular: 400, Bold: 700 }),
            ...statics('Lato', { Italic: 400, BoldItalic: 700 }, true),
        ],
    },
    {
        id: 'nunito',
        name: 'Nunito',
        description:
            'Arredondada e simpática, confortável para ler conversas longas.',
        role: 'sans',
        files: [variable('Nunito', [400, 800])],
    },
    {
        id: 'rubik',
        name: 'Rubik',
        description: 'Cantos levemente arredondados, com um ar amigável.',
        role: 'sans',
        files: [variable('Rubik', [400, 800])],
    },
    {
        id: 'noto-sans',
        name: 'Noto Sans',
        description: 'Neutra e equilibrada, do projeto Noto do Google.',
        role: 'sans',
        files: [variable('NotoSans', [400, 800])],
    },
    {
        id: 'manrope',
        name: 'Manrope',
        description: 'Moderna e compacta, entre o geométrico e o grotesco.',
        role: 'sans',
        files: [variable('Manrope', [400, 800])],
    },
    {
        id: 'outfit',
        name: 'Outfit',
        description: 'Geométrica e limpa, com cara de marca moderna.',
        role: 'sans',
        files: [variable('Outfit', [100, 900])],
    },
    {
        id: 'figtree',
        name: 'Figtree',
        description: 'Limpa e amigável, ótima para interfaces.',
        role: 'sans',
        files: [variable('Figtree', [400, 800])],
    },
    {
        id: 'plus-jakarta-sans',
        name: 'Plus Jakarta Sans',
        description: 'Moderna, com formas abertas e um toque elegante.',
        role: 'sans',
        files: [variable('PlusJakartaSans', [400, 800])],
    },
    {
        id: 'lexend',
        name: 'Lexend',
        description:
            'Criada para facilitar a leitura, com letras mais abertas e espaçadas.',
        role: 'sans',
        files: [variable('Lexend', [100, 900])],
    },
    {
        id: 'atkinson-hyperlegible-next',
        name: 'Atkinson Hyperlegible Next',
        description:
            'Pensada para quem tem baixa visão, com letras fáceis de diferenciar.',
        role: 'sans',
        files: [variable('AtkinsonHyperlegibleNext', [400, 800])],
    },
    {
        id: 'quicksand',
        name: 'Quicksand',
        description: 'Arredondada e leve, com traços finos e divertidos.',
        role: 'sans',
        files: [variable('Quicksand', [300, 700])],
    },
    {
        id: 'comfortaa',
        name: 'Comfortaa',
        description: 'Arredondada e geométrica, com um jeito descontraído.',
        role: 'sans',
        files: [variable('Comfortaa', [300, 700])],
    },
    {
        id: 'comic-neue',
        name: 'Comic Neue',
        description:
            'Uma versão mais caprichada da Comic Sans, com regular, negrito e itálico.',
        role: 'sans',
        files: [
            ...statics('ComicNeue', { Regular: 400, Bold: 700 }),
            ...statics('ComicNeue', { Italic: 400, BoldItalic: 700 }, true),
        ],
    },
    {
        id: 'jetbrains-mono',
        name: 'JetBrains Mono',
        description:
            'Monoespaçada feita para programar, com ligaduras nos símbolos.',
        role: 'mono',
        files: [variable('JetBrainsMono', [400, 800])],
    },
    {
        id: 'fira-code',
        name: 'Fira Code',
        description:
            'Monoespaçada com ligaduras que juntam símbolos como => e !=.',
        role: 'mono',
        files: [variable('FiraCode', [400, 700])],
    },
    {
        id: 'cascadia-code',
        name: 'Cascadia Code',
        description:
            'A monoespaçada do Terminal do Windows, divertida e com ligaduras.',
        role: 'mono',
        files: [variable('CascadiaCode', [200, 700])],
    },
    {
        id: 'source-code-pro',
        name: 'Source Code Pro',
        description: 'Monoespaçada clássica da Adobe, limpa e legível.',
        role: 'mono',
        files: [variable('SourceCodePro', [200, 900])],
    },
    {
        id: 'ibm-plex-mono',
        name: 'IBM Plex Mono',
        description: 'Monoespaçada da IBM, com um estilo técnico e elegante.',
        role: 'mono',
        files: statics('IBMPlexMono', { Regular: 400, Bold: 700 }),
    },
    {
        id: 'noto-sans-mono',
        name: 'Noto Sans Mono',
        description: 'Monoespaçada neutra do projeto Noto do Google.',
        role: 'mono',
        files: [variable('NotoSansMono', [400, 800])],
    },
]
