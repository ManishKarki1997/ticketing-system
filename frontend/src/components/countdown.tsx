import { formatCountdown } from '@/lib/date';
import React from 'react'

function Countdown({ to, className }: { to: string, className?: string }) {
    const [now, setNow] = React.useState(() => Date.now());

    React.useEffect(() => {
        const timer = setInterval(() => setNow(Date.now()), 1000)
        return () => clearInterval(timer)
    }, [])

    return (
        <div className={className}>
            {formatCountdown(new Date(to).getTime() - now)}
        </div>
    )
}

export default Countdown