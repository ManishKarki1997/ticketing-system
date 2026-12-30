import { randomUUID } from 'node:crypto'
import { afterAll, beforeAll, expect, test } from "vitest";
import { pool } from "../src/db/db";


const API = process.env.API_URL ?? "http://localhost:5174/api/v1";

// constant user id
const userId = randomUUID();

// holding the events created so that we can delete it
// otherwise we can't delete user (in afterAll) since there might be bookings that reference this userId
const eventIds: string[] = [];

beforeAll(async () => {
    // create a user on each test
    await pool.query("INSERT INTO users (id, name, email) VALUES ($1, 'Test user', $2)", [
        userId,
        `${userId}@test.local`,
    ]);
});

afterAll(async () => {
    await pool.query(
        "DELETE FROM tickets WHERE tier_id IN (SELECT id FROM tiers WHERE event_id = ANY($1))",
        [eventIds],
    );
    await pool.query("DELETE FROM bookings WHERE event_id = ANY($1)", [eventIds]);
    await pool.query("DELETE FROM tiers WHERE event_id = ANY($1)", [eventIds]);
    await pool.query("DELETE FROM events WHERE id = ANY($1)", [eventIds]);
    await pool.query("DELETE FROM users WHERE id = $1", [userId]);
    await pool.end();
});

type TestEvent = Awaited<ReturnType<typeof createEvent>>;


async function post(path: string, body: unknown) {
    const res = await fetch(`${API}${path}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
    });
    return { status: res.status, body: await res.json() };
}


async function createEvent(ticketCount: number) {
    const eventId = randomUUID();
    const tierId = randomUUID();

    eventIds.push(eventId);

    await pool.query(
        `INSERT INTO events (id, name, venue_name, venue_timezone, starts_at)
         VALUES ($1, 'Test event', 'Test venue', 'UTC', now() + interval '30 days')`,
        [eventId],
    );

    await pool.query(
        "INSERT INTO tiers (id, event_id, name, price_in_cents) VALUES ($1, $2, 'VIP', 10000)",
        [tierId, eventId],
    );

    for (let i = 1; i <= ticketCount; i++) {
        await pool.query("INSERT INTO tickets (id, tier_id, label) VALUES ($1, $2, $3)", [
            randomUUID(),
            tierId,
            `V-${i}`,
        ]);
    }

    return { eventId, tierId };
}

const reserve = (event: TestEvent, quantity: number, idempotencyKey: string = randomUUID()) =>
    post("/bookings/reserve", {
        userId,
        eventId: event.eventId,
        idempotencyKey,
        items: [{ tierId: event.tierId, quantity }],
    });

const bookingCount = async (event: TestEvent) => {
    const { rows } = await pool.query("SELECT id FROM bookings WHERE event_id = $1", [event.eventId]);
    return rows.length;
}

// returns the statuses of a ticket for a tier
const ticketStatuses = async (event: TestEvent) => {
    const { rows } = await pool.query("SELECT status FROM tickets WHERE tier_id = $1", [event.tierId]);
    return rows.map((r) => r.status);
};

// simulate payment api
const pay = (bookingId: string, outcome: "success" | "failure") =>
    post(`/bookings/${bookingId}/pay`, { userId, bookingId, outcome });

// returns status for a booking
const bookingStatus = async (bookingId: string) => {
    const { rows } = await pool.query("SELECT status FROM bookings WHERE id = $1", [bookingId]);
    return rows[0].status;
};

// Reserve
test("100 people want the same ticket, only one gets it", async () => {
    // exactly one ticket for the event
    const event = await createEvent(1)

    const results = await Promise.all(Array.from({ length: 100 }).map(() => {
        return reserve(event, 1)
    }))

    expect(results.filter(r => r.status < 300)).toHaveLength(1) // only one get the success status (200 or 201)
    expect(results.filter(r => r.status === 409)).toHaveLength(99) // the rest get 409 error
    expect(await bookingCount(event)).toBe(1)
})

test("same request sent 10 times creates one booking", async () => {
    const event = await createEvent(10)
    const key = randomUUID();

    const results = await Promise.all(Array.from({ length: 10 }).map(() => {
        // 2 tickets are reserved for the event
        return reserve(event, 2, key)
    }))

    // only one unique booking ids
    expect(new Set(results.map(r => r.body.data.id)).size).toBe(1)

    // ensure two tickets are reserved for the booking
    expect((await ticketStatuses(event)).filter(s => s === 'reserved')).toHaveLength(2)
})


// Payment
test("clicking pay 5 times at once only charges one time", async () => {
    const event = await createEvent(2);

    // reserve the two tickets for that event
    const bookingId = (await (reserve(event, 2))).body.data.id;

    const results = await Promise.all(Array.from({ length: 5 }).map(() => {
        return pay(bookingId, "success")
    }))

    // only one request reached the payment, the other four were refused
    expect(results.filter(r => r.status === 200)).toHaveLength(1)
    expect(await bookingStatus(bookingId)).toBe("confirmed")

    // for both tickets, their statuses are 'booked'
    expect(await (ticketStatuses(event))).toEqual(['booked', 'booked'])
})