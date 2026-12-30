import { expect, test } from 'bun:test'
import { Glob } from 'bun'
import { lazyStyles } from '../styles'

const root = `${import.meta.dir}/..`

test('os estilos só são criados no primeiro uso', () => {
    let created = 0
    const useStyles = lazyStyles(() => {
        created++
        return () => ({ created })
    })
    expect(created).toBe(0)
    expect(useStyles()).toEqual({ created: 1 })
    expect(useStyles()).toEqual({ created: 1 })
})

test('nenhum arquivo cria estilos ao carregar o plugin', async () => {
    const eager: string[] = []
    for await (const file of new Glob('{*,ui/*}.tsx').scan(root))
        if (
            /^const \w+ = Design\./m.test(
                await Bun.file(`${root}/${file}`).text(),
            )
        )
            eager.push(file)
    expect(eager).toEqual([])
})
