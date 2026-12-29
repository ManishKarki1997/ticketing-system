import { Request, Response, Router } from "express";
import { pool } from "..//db/db";
import { HTTPError } from "../lib/error";

export const bookingsRouter = Router();

const TICKET_RESERVE_DURATION = '10 minutes'
// const TICKET_RESERVE_DURATION = '30 seconds' // testing purpose

async function fakePayment(outcome: 'success' | 'failure') {
    await new Promise(resolve => setTimeout(resolve, 1000)) // wait 1s
    return outcome === 'success'
}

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


bookingsRouter.post(`/:bookingId/pay`, async (req: Request, res: Response) => {
    const input = req.body as {
        userId: string;
        bookingId: string;
        outcome: "success" | "failure" // simulating either sucessful or failedpayment
    };


    const { rows } = await pool.query(`
            SELECT id, user_id, status, event_id
            FROM bookings 
            WHERE id = $1
            `, [input.bookingId])

    const booking = rows[0]
    if (!booking) {
        throw new HTTPError(404, "Booking not found")
    }

    if (booking.user_id !== input.userId) {
        throw new HTTPError(422, "Booking does not belong to you")
    }

    // mark booking as processing only if at least one of the tickets hasn't expired
    // "at least" is fine here since for a booking all tickets have the same reserved_until
    const { rowCount } = await pool.query(`
                UPDATE bookings
                SET status = 'processing'
                WHERE id = $1 AND user_id = $2 AND status = 'pending'
                AND EXISTS (
                    SELECT 1 
                    FROM tickets
                    WHERE booking_id = $1 AND status = 'reserved' AND reserved_until > now()
                    )
            `, [input.bookingId, input.userId])

    // if two requests arrive at the same time for payment
    // first one locks the row sets status to processing
    // second request arrives, but it finds that status is now 'processing', not 'pending' so rowCount is 0, so throw the error
    if (!rowCount) {
        throw new HTTPError(409, "This booking has already expired or was already paid")
    }

    // simulate payment
    // in real system, when the user click on pay button, it would just call this route
    // backend sets up the payment intent with the price amount, passes in idempotency key and returns success response
    // the frontend then redirects to the payment provider's payment page, completes the payment
    // the provider then hits our webhook route. in that route the following code (after fakePayment) will run
    const paymentSuccessful = await fakePayment(input.outcome)

    let status: string;
    const client = await pool.connect();

    try {
        await client.query("BEGIN")
        if (paymentSuccessful) {
            const { rowCount } = await client.query(`
                        UPDATE tickets
                        SET status = 'booked'
                        WHERE booking_id = $1 AND status = 'reserved' AND reserved_until > now()
                    `, [input.bookingId])

            status = rowCount ? "confirmed" : "refund_required"
        } else {
            await client.query(`
                    UPDATE tickets
                    SET status = 'available', booking_id = NULL, reserved_until = NULL
                    WHERE booking_id = $1 AND status = 'reserved'
                `, [input.bookingId])

            status = 'failed'
        }

        await client.query(`
            UPDATE bookings
            SET status = $1
            WHERE id = $2
        `, [status, input.bookingId])

        await client.query("COMMIT")
    } catch (error) {
        client.query("ROLLBACK")
        throw new HTTPError(422, "Could not complete booking")
    } finally {
        client.release()
    }

    res.json({
        message: `Payment Processed`,
        data: {
            id: input.bookingId,
            status
        }
    })

})