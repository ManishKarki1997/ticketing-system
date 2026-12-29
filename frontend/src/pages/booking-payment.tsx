import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import { useCurrentUser } from "@/hooks/use-current-user";
import { useTimeLeft } from "@/hooks/use-time-left";
import { api } from "@/lib/api";
import { formatCountdown } from "@/lib/date";
import { formatUsd } from "@/lib/money";
import type { BookingDetail } from "@/types/types";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import React from "react";
import { useNavigate, useParams } from "react-router";

const STATUS_MESSAGE: Partial<Record<BookingDetail["status"], string>> = {
    processing: "Your payment is being processed.",
    confirmed: "Your tickets are booked successfully.",
    failed: "Payment failed, so your tickets were released.",
    refund_required: "Your reservation ran out during payment. You will be refunded.",
}

const ReservationExpiredComponent = () => {
    return (
        <div className="text-center bg-red-100 px-4 py-4 rounded-lg border border-red-200">
            <p className="text-red-500">
                Window to pay has expired. You will be refunded if your payment went
                through.
            </p>
        </div>
    );
};

function BookingPayment() {
    const { bookingId } = useParams();
    const navigate = useNavigate();
    const queryClient = useQueryClient();
    const { data: user } = useCurrentUser();

    const { data, isPending, error } = useQuery({
        queryKey: ["bookings", { bookingId }],
        queryFn: () => api<{ data: BookingDetail }>(`/bookings/${bookingId}`),
    });

    const reservedUntil = data?.data?.tickets[0]?.reserved_until; // all tickets have the same reserved_until value for this booking
    const msLeft = useTimeLeft(reservedUntil);
    const isExpired = msLeft <= 0;

    const payMutation = useMutation({
        mutationFn: (input: any) =>
            api<{ data: { status: BookingDetail['status'] } }>(`/bookings/${bookingId}/pay`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify(input),
            }),
        onSettled: () => queryClient.invalidateQueries({ queryKey: ["bookings", { bookingId }] })
    });

    const handlePayment = React.useCallback(
        async ({ outcome }: { outcome: "success" | "failure" }) => {
            try {
                if (!user) {
                    toast.add({
                        type: "error",
                        title: "Could not determine user",
                    });
                    return;
                }

                const res = await payMutation.mutateAsync({
                    outcome,
                    bookingId,
                    userId: user.id,
                });

                if (res.data.status === "confirmed") {
                    toast.add({ title: "Tickets booked successfully" });
                }
                else if (res.data.status === "refund_required") {
                    toast.add({
                        type: "error",
                        title: "Your hold ran out. You'll be refunded",
                    });
                }
                else {
                    toast.add({
                        type: "error",
                        title: "Payment failed. Your tickets were released",
                    });
                }
            } catch (error) {
                toast.add({
                    type: "error",
                    title: "Couldn't complete payment",
                    description:
                        error instanceof Error ? error.message : "Something went wrong",
                });
            }
        },
        [bookingId, payMutation, user],
    );

    if (isPending) {
        return (
            <div>
                <p>Loading booking</p>
            </div>
        );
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

    const booking = data?.data;

    return (
        <div className="mx-auto max-w-6xl space-y-6">
            <div className="flex items-start justify-between gap-4">
                <div>
                    <h3 className="text-lg font-semibold">{booking.event_name}</h3>
                    <p className="text-sm text-muted-foreground">Booking {booking.id}</p>
                </div>
                <span className="rounded-full border px-3 py-1 text-sm capitalize font-semibold">
                    {booking.status.replace("_", " ")}
                </span>
            </div>

            {
                booking.status === 'pending' &&
                <>
                    {isExpired ? (
                        <ReservationExpiredComponent />
                    ) : (
                        <div className="flex w-full items-center justify-center gap-2">
                            <p className="font-medium">Pay within</p>
                            <span className="...">{formatCountdown(msLeft)}</span>
                        </div>
                    )}
                </>
            }
            <div className="rounded-lg">
                <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
                    {booking.tickets.map((ticket) => (
                        <div
                            key={ticket.label}
                            className="flex items-center justify-between px-4 py-3 border rounded-lg"
                        >
                            <div>
                                <p className="font-medium">{ticket.label}</p>
                                <p className="text-sm text-muted-foreground">
                                    {ticket.tier_name}
                                </p>
                            </div>
                            <p>{formatUsd(ticket.price_in_cents)}</p>
                        </div>
                    ))}
                </div>

                <div className="flex items-center justify-between border-t px-4 py-3 font-semibold">
                    <p>Total ({booking.tickets.length} tickets)</p>
                    <p>{formatUsd(booking.total_cents)}</p>
                </div>
            </div>

            <div className="flex flex-col justify-center gap-4">
                {
                    booking.status === 'pending' ?
                        <>
                            <Button
                                onClick={() => handlePayment({ outcome: "success" })}
                                disabled={isExpired || payMutation.isPending}
                                className="w-full h-10 text-lg"
                            >
                                Pay
                            </Button>

                            <Button
                                variant="outline"
                                onClick={() => handlePayment({ outcome: "failure" })}
                                disabled={isExpired || payMutation.isPending}
                                className="w-full h-10 text-red-600"
                            >
                                Pay (Simulate Failure)
                            </Button>

                        </>
                        :
                        <p className="text-center">{STATUS_MESSAGE[booking.status]}</p>
                }

                <Button variant="ghost" className={""} onClick={() => navigate(-1)}>
                    Go Back
                </Button>
            </div>
        </div>
    );
}

export default BookingPayment;
