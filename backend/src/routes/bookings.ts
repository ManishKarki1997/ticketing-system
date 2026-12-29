import { Request, Response, Router } from "express";
import { pool } from "..//db/db";

export const bookingsRouter = Router();

bookingsRouter.post("/reserve", async (req: Request, res: Response) => {
    const input = req.body as {
        userId: string;
        eventId: string;
        idempotencyKey: string;
        items: { tierId: string; quantity: number }[];
    };

    let isItemsValid = true;

    if (input.items.length === 0) {
        isItemsValid = false;
    }

    if (input.items.some((item) => item.quantity < 0)) {
        isItemsValid = false;
    }

    if (!isItemsValid) {
        return res.json({
            message: "Invalid items",
            data: null,
        });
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
                throw new Error("Invalid tier provided");
            }

            return tier.price_in_cents * item.quantity + acc;
        }, 0);

        // create a booking as status of "pending"
        const { rows: created } = await client.query(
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

        // meaning there's already existing booking for that user+idempotency key
        // so just fetch those and return it, no need to rebook again
        if (!created[0]) {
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
                throw new Error(`Not enough tickets available`);
            }

            await client.query(
                `
                UPDATE tickets
                -- SET status='reserved', booking_id=$1, reserved_until = now() + interval '10 minutes'
                SET status='reserved', booking_id=$1, reserved_until = now() + interval '30 seconds'
                WHERE id = ANY($2)
            `,
                [created[0].id, tickets.map((t) => t.id)],
            );
        }

        await client.query("COMMIT");
        res.json({
            message: "Tickets reserved successfully",
        });
    } catch (error) {
        await client.query("ROLLBACK");
        throw error;
    } finally {
        client.release();
    }
});
