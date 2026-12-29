import { Request, Response, Router } from "express";
import { pool } from "..//db/db";
import { HTTPError } from "../lib/error";

export const bookingsRouter = Router();

const TICKET_RESERVE_DURATION = '10 minutes'
// const TICKET_RESERVE_DURATION = '30 seconds' // testing purpose

bookingsRouter.post("/reserve", async (req: Request, res: Response) => {
    const input = req.body as {
        userId: string;
        eventId: string;
        idempotencyKey: string;
        items: { tierId: string; quantity: number }[];
    };


    if (
        !input.items.length
        || input.items.some(item => !Number.isInteger(item.quantity) || item.quantity < 1)
    ) {
        throw new HTTPError(400, "Invalid items")
    }

    const client = await pool.connect();

    try {
        await client.query("BEGIN");
        // load the event's tiers and calculate the total from their prices;
        const { rows: eventTiers } = await client.query(
            `SELECT id, name, price_in_cents
            FROM tiers
            WHERE event_id = $1
            ORDER BY price_in_cents DESC`,
            [input.eventId],
        );

        const totalPrice = input.items.reduce((acc, item) => {
            const tier = eventTiers.find((t) => t.id === item.tierId);
            if (!tier) {
                throw new HTTPError(400, "Invalid tier provided");
            }

            return tier.price_in_cents * item.quantity + acc;
        }, 0);

        // create a booking as status of "pending"
        const { rows: bookings } = await client.query(
            `
            INSERT INTO bookings
            (user_id,event_id,status,total_cents,idempotency_key)
            VALUES($1, $2, $3, $4, $5)    
            ON CONFLICT(user_id, idempotency_key) DO NOTHING
            RETURNING *
        `,
            [
                input.userId,
                input.eventId,
                "pending",
                totalPrice,
                input.idempotencyKey,
            ],
        );

        const newBooking = bookings[0]

        // meaning there's already existing booking for that user+idempotency key
        // so just fetch those and return it, no need to rebook again
        if (!newBooking) {
            const { rows: existing } = await client.query(
                `
                SELECT * 
                FROM bookings
                WHERE user_id = $1 AND idempotency_key = $2
            `,
                [input.userId, input.idempotencyKey],
            );

            await client.query("COMMIT");
            return res.json({
                message: "Already reserved",
                data: existing[0],
            });
        }

        for (const item of input.items) {
            const { rows: tickets } = await client.query(
                `
                    SELECT * 
                    FROM tickets
                    WHERE
                        tier_id = $1 
                        AND (status = 'available'
                            OR (status = 'reserved' AND reserved_until < now()))    
                    ORDER BY label
                    LIMIT $2
                    FOR UPDATE SKIP LOCKED
                `,
                [item.tierId, item.quantity],
            );

            if (tickets.length < item.quantity) {
                throw new HTTPError(409, `Not enough tickets available`);
            }

            await client.query(
                `
                UPDATE tickets
                SET status='reserved', booking_id=$1, reserved_until = now() + $2::interval
                WHERE id = ANY($3)
            `,
                [newBooking.id, TICKET_RESERVE_DURATION, tickets.map((t) => t.id)],
            );
        }

        await client.query("COMMIT");
        res.json({
            message: "Tickets reserved successfully",
            data: newBooking
        });
    } catch (error) {
        await client.query("ROLLBACK");
        throw error;
    } finally {
        client.release();
    }
});


bookingsRouter.get(`/:bookingId`, async (req: Request, res: Response) => {
    const { bookingId } = req.params

    const { rows: bookingRows } = await pool.query(
        `
            SELECT bookings.id, status, total_cents, events.name as event_name, events.id as event_id
            FROM bookings
            JOIN events on events.id = bookings.event_id
            WHERE bookings.id = $1
            LIMIT 1
        `, [bookingId]
    )

    if (!bookingRows[0]) {
        throw new HTTPError(404, "Booking not found")
    }

    const { rows: tickets } = await pool.query(`
        SELECT tiers.name as tier_name, tiers.price_in_cents, tickets.label, tickets.reserved_until
        FROM tickets
        JOIN tiers ON tiers.id = tickets.tier_id
        WHERE tickets.booking_id = $1
        ORDER BY tickets.label
    `, [bookingId])

    return res.json({
        message: "Booking fetched successfully",
        data: {
            ...bookingRows[0],
            tickets
        }
    })
})

