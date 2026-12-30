type Host = Record<string, object>

const HostModule = /^(@huecord\/|react$|react\/|react-native$)/

export async function loadWithHost(
    entry: string,
    host: Host,
    globals: Record<string, unknown> = {},
) {
    const { outputs } = await Bun.build({
        entrypoints: [entry],
        format: 'cjs',
        plugins: [
            {
                name: 'host',
                setup(build) {
                    build.onResolve({ filter: /.*/ }, ({ path }) =>
                        path in host || HostModule.test(path)
                            ? { path, namespace: 'host' }
                            : undefined,
                    )
                    build.onLoad(
                        { filter: /.*/, namespace: 'host' },
                        ({ path }) => ({
                            contents: `module.exports = host[${JSON.stringify(path)}] ?? {}`,
                            loader: 'js',
                        }),
                    )
                },
            },
        ],
    })
    const module = { exports: {} as any }
    const scope = {
        host,
        module,
        exports: module.exports,
        plugin: (options: unknown) => options,
        ...globals,
    }
    new Function(...Object.keys(scope), await outputs[0].text())(
        ...Object.values(scope),
    )
    return module.exports
}
