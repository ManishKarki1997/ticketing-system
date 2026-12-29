import Countdown from "@/components/countdown";
import TicketPicker from "@/components/tickets/ticket-picker";
import TicketTierSeats from "@/components/tickets/ticket-tier-seats";
import { Button } from "@/components/ui/button";
import { STATUS_COLORS } from "@/constants/constants";
import { api } from "@/lib/api";
import { formatDate } from "@/lib/date";
import type { EventDetail, EventTickets } from "@/types/types";
import { useQuery } from "@tanstack/react-query";
import { cn } from "cn";
import React from "react";
import { Link, useParams } from "react-router";

function Legend() {
    return <div className="flex items-start justify-start gap-6">
        <div className='flex items-center justify-center gap-2'>
            <div className={cn("h-8 w-8 border border-border rounded-lg  hover:shadow-lg", STATUS_COLORS["available"])} />
            <p>Available</p>
        </div>
        <div className='flex items-center justify-center gap-2'>
            <div className={cn("h-8 w-8 border border-border rounded-lg  hover:shadow-lg", STATUS_COLORS["reserved"])} />
            <p>Reserved</p>
        </div>
        <div className='flex items-center justify-center gap-2'>
            <div className={cn("h-8 w-8 border border-border rounded-lg  hover:shadow-lg", STATUS_COLORS["booked"])} />
            <p>Booked</p>
        </div>
    </div>

}

function EventDetailPage() {
    const [isPickerOpen, setIsPickerOpen] = React.useState(false);

    const { eventId } = useParams();
    const { data, isPending, error } = useQuery({
        queryKey: ["events", { eventId }],
        queryFn: () => api<EventDetail>(`/events/${eventId}`),
    });

    const {
        data: eventTicketsData,
        // isPending: isPendingEventTickets,
        // error: eventTicketSeError
    } = useQuery({
        queryKey: ["events", { eventId }, "tickets"],
        queryFn: () => api<EventTickets>(`/events/${eventId}/tickets`),
        enabled: !!data?.data,
        refetchInterval: 5000 // refetch every 5s
    });

    const ticketsByTier = React.useMemo(
        () => Object.groupBy(eventTicketsData?.data ?? [], (t) => t.tier_id),
        [eventTicketsData?.data],
    );

    if (isPending) {
        return (
            <div>
                <p>Loading event...</p>
            </div>
        );
    }

    if (error) {
        return (
            <div className="mx-auto mt-16 max-w-md space-y-3 rounded-lg border border-red-400 border-dashed p-8 text-center">
                <h3 className="text-lg font-semibold text-red-500">
                    Couldn't load this event
                </h3>
                <p className="text-sm text-muted-foreground">{error.message}</p>
                <Link
                    to="/events"
                    className="inline-block text-sm text-primary underline underline-offset-4"
                >
                    Back to events
                </Link>
            </div>
        );
    }

    const event = data.data;

    return (
        <div>
            <div className="w-full flex items-center justify-between flex-wrap gap-4 sticky bg-background top-14 py-4 left-0 z-1">
                <div>
                    <h3 className="text-lg font-semibold">{event?.name}</h3>
                    <p className="text-sm text-muted-foreground font-medium">
                        {formatDate(event.starts_at)}
                    </p>
                    <p className="text-muted-foreground mb-1">{event?.description}</p>
                    <Legend />
                </div>
                <div className="">
                    <p>{event?.venue_name}</p>
                    <Countdown to={event.starts_at} className="text-primary" />

                    <Button
                        className={"mt-1 w-full"}
                        onClick={() => {
                            setIsPickerOpen(true);
                        }}
                    >
                        Reserve Ticket
                    </Button>
                </div>
            </div>


            <div className="mt-8 space-y-8">
                {event.tiers.map((tier) => (
                    <TicketTierSeats
                        key={tier.id}
                        tier={tier}
                        tickets={ticketsByTier[tier.id] ?? []}
                    />
                ))}
            </div>

            <TicketPicker
                eventId={event.id}
                tiers={(event.tiers || []).map((t) => ({
                    ...t,
                    maximumTickets: ticketsByTier[t.id]?.filter(ticket => ticket.ticket_status === 'available')?.length || 0,
                }))}
                isOpen={isPickerOpen}
                onClose={() => setIsPickerOpen(false)}
            />
        </div>
    );
}

export default EventDetailPage;
