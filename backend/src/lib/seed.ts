import { faker } from "@faker-js/faker";
import { PoolClient } from "pg";
import { pool } from "../db/db";
import { v7 as uuidv7 } from "uuid";

faker.seed(42);

const VENUES = [
    { venueName: "Dasharath Stadium, Kathmandu", venueTimezone: "Asia/Kathmandu" },
    { venueName: "Riverside Hall, New York", venueTimezone: "America/New_York" },
    { venueName: "Camden Rooms, London", venueTimezone: "Europe/London" },
    { venueName: "Harbour Arena, Sydney", venueTimezone: "Australia/Sydney" },
    { venueName: "Madison Square Garden, New York", venueTimezone: "America/New_York" },
    { venueName: "MetLife Stadium, New Jersey", venueTimezone: "America/New_York" },
    { venueName: "Barclays Center, Brooklyn", venueTimezone: "America/New_York" },
    { venueName: "TD Garden, Boston", venueTimezone: "America/New_York" },
    { venueName: "United Center, Chicago", venueTimezone: "America/Chicago" },
    { venueName: "Tokyo Dome, Tokyo", venueTimezone: "Asia/Tokyo" },
];

const TIERS = [
    { name: "VIP", prefix: "V", priceInCents: 10_000, quantity: 40 },
    { name: "Front Row", prefix: "F", priceInCents: 5_000, quantity: 120 },
    { name: "GA", prefix: "GA", priceInCents: 1_000, quantity: 600 },
];


export const createUserSeeds = ({ count = 10000 }: { count?: number }) => {
    return Array.from({ length: count }).map((_, i) => ({
        id: uuidv7(),
        name: faker.person.fullName(),
        email: `${i}.${faker.internet.email()}`,
    }))
}

export const createEventSeeds = ({ count = 100 }: { count?: number }) => {
    return Array.from({ length: count }, () => ({
        id: uuidv7(),
        name: `${faker.music.genre()} ${faker.helpers.arrayElement([
            "Festival",
            "Concert",
            "Live Show",
        ])}`,
        description: faker.lorem.sentence(),
        ...faker.helpers.arrayElement(VENUES),
        venue: faker.location.city(),
        capacity: faker.number.int({ min: 100, max: 2000 }),
        startsAt: faker.date.soon({ days: 90 }),
    }));
}

export const createTierSeeds = (events: { id: string }[]) =>
    events.flatMap((event) =>
        TIERS.map(({ name, priceInCents }) => ({
            id: uuidv7(),
            eventId: event.id,
            name,
            priceInCents,
        })),
    );

export const createTicketSeeds = (tiers: { id: string; name: string }[]) =>
    tiers.flatMap((tier) => {
        const config = TIERS.find((t) => t.name === tier.name);
        if (!config) throw new Error(`Unknown tier: ${tier.name}`);

        return Array.from({ length: config.quantity }, (_, i) => ({
            id: uuidv7(),
            tierId: tier.id,
            label: `${config.prefix}-${String(i + 1).padStart(3, "0")}`, // V-007
            status: "available" as const,
            reservedUntil: null,
            bookingId: null,
        }));
    });


const insertRows = async (client: PoolClient, table: string, columns: string[], rows: unknown[][]) => {
    for (let i = 0; i < rows.length; i += 1000) {
        const batch = rows.slice(i, i + 1000);
        const placeholders = batch
            .map((_, r) => `(${columns.map((_, c) => `$${r * columns.length + c + 1}`).join(",")})`)
            .join(",");
        await client.query(`INSERT INTO ${table} (${columns.join(",")}) VALUES ${placeholders}`, batch.flat());
    }
};


export const seedDb = async () => {
    const users = createUserSeeds({})
    const events = createEventSeeds({})
    const tiers = createTierSeeds(events)
    const tickets = createTicketSeeds(tiers)

    const client = await pool.connect()

    try {
        await client.query("BEGIN")
        await client.query("TRUNCATE tickets, tiers, events, users, bookings")

        await insertRows(client, "users", ['id', 'name', 'email'],
            users.map(u => [u.id, u.name, u.email])
        )

        await insertRows(client, 'events', ['id', 'name', 'description', 'venue_name', 'venue_timezone', 'starts_at'],
            events.map(e => [e.id, e.name, e.description, e.venueName, e.venueTimezone, e.startsAt])
        )

        await insertRows(client, 'tiers', ['id', 'event_id', 'name', 'price_in_cents'],
            tiers.map(t => [t.id, t.eventId, t.name, t.priceInCents])
        )

        await insertRows(client, 'tickets', ['id', 'tier_id', 'label', 'status'],
            tickets.map(t => [t.id, t.tierId, t.label, t.status])
        )

        await client.query("COMMIT")
    } catch (error) {
        await client.query("ROLLBACK");
        throw error;
    } finally {
        client.release();
    }
}

seedDb().finally(() => pool.end())