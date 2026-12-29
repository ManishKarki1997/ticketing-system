
export type Event = {
    id: string;
    name: string;
    description: string;
    venue_name: string;
    venue_timezone: string;
    starts_at: string;
}
export type EventCursor = { startsAt: string; id: string; }
export type EventsPage = { data: Event[]; nextCursor: EventCursor | null }

export type Tier = {
    id: string;
    name: string;
    event_id: string;
    price_in_cents: number;
}

export type Ticket = {
    ticket_id: string;
    ticket_label: string;
    tier_id: string;
    label: string;
    ticket_status: "available" | "reserved" | "booked"
}


export type EventDetail = {
    data: Event & { tiers: Tier[] };
    message: string
}

export type EventTickets = {
    data: Ticket[];
    message: string
}

export type ReserveInput = {
    userId: string;
    eventId: string;
    idempotencyKey: string;
    items: { tierId: string; quantity: number }[]
}

export type BookingDetail = {
    id: string;
    status: 'pending' | 'processing' | 'confirmed' | 'failed' | 'expired' | 'refund_required';
    total_cents: number;
    event_name: string;
    event_id: string;
    tickets: {
        tier_name: string;
        price_in_cents: number;
        label: string;
        reserved_until: string;
    }[];
};