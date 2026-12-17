const MaxBadge = 99

export const badgeText = (count: number | null | undefined) =>
    !count || !Number.isFinite(count) || count < 1
        ? null
        : count > MaxBadge
          ? `${MaxBadge}+`
          : String(Math.floor(count))
