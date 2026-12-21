export interface TreeElement {
    props: Record<string, any>
}

export interface TreeOps<E extends TreeElement> {
    isElement(node: unknown): node is E
    clone(element: E, props: Record<string, unknown>): E
}

export type TreeVisitor<E> = (element: E) => E | undefined

const MaxDepth = 30

export function withColor(style: unknown, color: string): unknown[] {
    return style == null ? [{ color }] : [style, { color }]
}

export function mapTree<E extends TreeElement>(
    node: unknown,
    ops: TreeOps<E>,
    visit: TreeVisitor<E>,
    depth = 0,
): unknown {
    if (depth > MaxDepth) return node

    if (Array.isArray(node)) {
        let changed = false
        const result = node.map(child => {
            const updated = mapTree(child, ops, visit, depth + 1)
            if (updated !== child) changed = true
            return updated
        })
        return changed ? result : node
    }

    if (!ops.isElement(node)) return node

    const replaced = visit(node)
    if (replaced) return replaced

    let changes: Record<string, unknown> | undefined
    for (const [key, value] of Object.entries(node.props ?? {})) {
        if (!Array.isArray(value) && !ops.isElement(value)) continue

        const updated = mapTree(value, ops, visit, depth + 1)
        if (updated !== value) {
            changes ??= {}
            changes[key] = updated
        }
    }

    return changes ? ops.clone(node, changes) : node
}

export function colorInOrder<E extends TreeElement>(
    node: unknown,
    colors: readonly (string | undefined)[],
    ops: TreeOps<E>,
): unknown {
    let index = 0

    const walk = (current: unknown): unknown => {
        if (Array.isArray(current)) {
            let changed = false
            const result = current.map(child => {
                const updated = walk(child)
                if (updated !== child) changed = true
                return updated
            })
            return changed ? result : current
        }

        if (!ops.isElement(current)) return current

        const color = colors[index++]
        return color
            ? ops.clone(current, {
                  style: withColor(current.props.style, color),
              })
            : current
    }

    return walk(node)
}
