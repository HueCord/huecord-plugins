export interface ShikiIndex {
    languages: Record<string, string>
    themes: Record<string, { label: string; type: 'dark' | 'light' }>
}
