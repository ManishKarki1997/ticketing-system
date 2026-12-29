import { useTimeLeft } from "@/hooks/use-time-left";
import { formatCountdown } from "@/lib/date";

function Countdown({ to, className }: { to: string; className?: string }) {
    const msLeft = useTimeLeft(to);

    return <div className={className}>{formatCountdown(msLeft) ?? "-"}</div>;
}

export default Countdown;
