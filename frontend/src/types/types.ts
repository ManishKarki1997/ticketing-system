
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