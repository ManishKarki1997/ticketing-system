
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

export type EventDetail = {
    data: Event;
    message: string
}