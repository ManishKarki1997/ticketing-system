const formatter = new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short"
})

export const formatDate = (iso: string) => formatter.format(new Date(iso))

export const formatCountdown = (ms: number) => {
    if (ms <= 0) return `Started`

    const s = Math.floor(ms / 1000);
    const days = Math.floor(s / 86400);
    const hours = Math.floor((s % 86400) / 3600)
    const minutes = Math.floor((s % 3600) / 60);
    const seconds = (s % 60)

    const formatItems = [];
    if (days > 0) {
        formatItems.push(`${days}d`)
    }
    if (hours > 0) {
        formatItems.push(`${hours}h`)
    }
    if (minutes > 0) {
        formatItems.push(`${minutes}m`)
    }
    if (seconds > 0) {
        formatItems.push(`${seconds}s`)
    }

    return formatItems.filter(Boolean).join(' ')
}