export function lazyStyles<Hook extends (...args: never[]) => unknown>(
    create: () => Hook,
): Hook {
    let hook: Hook | undefined
    return ((...args: never[]) => {
        hook ??= create()
        return hook(...args)
    }) as Hook
}
