import React from "react"

export function useTimeLeft(to?: string) {
    const [now, setNow] = React.useState(() => Date.now())

    React.useEffect(() => {
        const timer = setInterval(() => setNow(Date.now()), 1000)
        return () => clearInterval(timer)
    }, [])

    return to ? new Date(to).getTime() - now : 0
}