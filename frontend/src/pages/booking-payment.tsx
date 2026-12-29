import { api } from '@/lib/api';
import type { BookingDetail } from '@/types/types';
import { useQuery } from '@tanstack/react-query';
import { Link, useParams } from 'react-router';
import { formatUsd } from '@/lib/money';
import { Button } from '@/components/ui/button';
import Countdown from '@/components/countdown';
import { useTimeLeft } from '@/hooks/use-time-left';
import { formatCountdown } from '@/lib/date';

const ReservationExpiredComponent = () => {
    return <div>
        <p className='text-red-500'>Window to pay has expired. You will be refunded if your payment went through.</p>
    </div>
}

function BookingPayment() {
    const { bookingId } = useParams();

    const { data, isPending, error } = useQuery({
        queryKey: ["bookings", { bookingId }],
        queryFn: () => api<{ data: BookingDetail }>(`/bookings/${bookingId}`),
    });


    const reservedUntil = data?.data?.tickets[0].reserved_until // all tickets have the same reserved_until value for this booking
    const msLeft = useTimeLeft(reservedUntil)
    const isExpired = msLeft <= 0

    if (isPending) {
        return <div>
            <p>Loading booking</p>
        </div>
    }

    if (error) {
        return (
            <div className="mx-auto mt-16 max-w-md space-y-3 rounded-lg border border-red-400 border-dashed p-8 text-center">
                <h3 className="text-lg font-semibold text-red-500">
                    Couldn't load this booking
                </h3>
                <p className="text-sm text-muted-foreground">{error.message}</p>
            </div>
        );
    }

    const booking = data?.data

    return (
        <div className="mx-auto max-w-lg space-y-6">
            <div className="flex items-start justify-between gap-4">
                <div>
                    <h3 className="text-lg font-semibold">{booking.event_name}</h3>
                    <p className="text-sm text-muted-foreground">Booking {booking.id}</p>

                </div>
                <span className="rounded-full border px-3 py-1 text-sm capitalize">
                    {booking.status.replace('_', ' ')}
                </span>
            </div>

            {isExpired ? (
                <ReservationExpiredComponent />
            ) : (
                <div className="flex w-full items-center justify-center gap-2">
                    <p className="font-medium">Pay within</p>
                    <span className="...">{formatCountdown(msLeft)}</span>
                </div>

            )}
            <div className="rounded-lg border">
                <ul className="divide-y">
                    {booking.tickets.map((ticket) => (
                        <li key={ticket.label} className="flex items-center justify-between px-4 py-3">
                            <div>
                                <p className="font-medium">{ticket.label}</p>
                                <p className="text-sm text-muted-foreground">{ticket.tier_name}</p>
                            </div>
                            <p>{formatUsd(ticket.price_in_cents)}</p>
                        </li>
                    ))}
                </ul>

                <div className="flex items-center justify-between border-t px-4 py-3 font-semibold">
                    <p>Total ({booking.tickets.length} tickets)</p>
                    <p>{formatUsd(booking.total_cents)}</p>
                </div>
            </div>

            <Button className="w-full h-10 text-lg">Pay</Button>
        </div>
    )
}

export default BookingPayment