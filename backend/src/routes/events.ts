import { Request, Response, Router } from 'express'
import { pool } from '../db/db';

export const eventsRouter = Router()
const PAGE_SIZE = 10;

const eventTicketscache = new Map<string, { expires: number; rows: Promise<unknown[]> }>();

eventsRouter.get("/", async (req: Request, res: Response) => {
    const { startsAt, id } = req.query

    const { rows } = await pool.query(
        `
            SELECT *
            FROM events
            WHERE $1::timestamptz IS NULL
                OR (starts_at, id) > ($1::timestamptz, $2::uuid)
            ORDER BY starts_at, id
            LIMIT $3
        `,
        [startsAt, id, PAGE_SIZE + 1]
    )

    const data = rows.slice(0, PAGE_SIZE)
    const last = data[data.length - 1]

    res.json({
        message: "Events fetched successfully",
        data,
        nextCursor: rows.length > PAGE_SIZE ? { startsAt: last.starts_at, id: last.id } : null,
    })
})

eventsRouter.get("/:eventId", async (req: Request, res: Response) => {
    const { eventId } = req.params

    const { rows } = await pool.query(`
            SELECT *
            FROM events
            WHERE id = $1::uuid
        `, [eventId])


    if (!rows[0]) {
        return res.status(404).json({
            message: "Event not found",
            data: null
        })
    }

    const { rows: tiers } = await pool.query(
        `SELECT id, name, price_in_cents
        FROM tiers
        WHERE event_id = $1
        ORDER BY price_in_cents DESC`,
        [eventId]
    )


    res.json({
        message: "Event fetched successfully",
        data: { ...rows[0], tiers }
    })
})

const LIST_EVENT_TICKETS_SQL = `
            SELECT 
                tiers.id as tier_id,
                tiers.name as tier_name,
                tiers.price_in_cents as tier_price_in_cents,
                tickets.label as ticket_label,
                tickets.id as ticket_id,
                CASE
                    WHEN tickets.status = 'reserved' AND tickets.reserved_until < now()
                        THEN 'available'
                    ELSE tickets.status
                END AS ticket_status
            FROM tickets
            JOIN tiers on tiers.id = tickets.tier_id
            WHERE tiers.event_id = $1
            ORDER BY tiers.price_in_cents DESC, tickets.label
        `


eventsRouter.get("/:eventId/tickets", async (req: Request, res: Response) => {
    const { eventId } = req.params

    let hit = eventTicketscache.get(String(eventId))

    // if nothing cached for this event or cached but expired (more than 1 second old)
    if (!hit || hit.expires <= Date.now()) {
        // we're not awaiting here purposely. we're caching the promise itself
        const rows = pool.query(LIST_EVENT_TICKETS_SQL, [eventId]).then(r => r.rows)

        // in case the promise throws an error, clear the cache for this eventId so that next request retries again
        rows.catch(() => eventTicketscache.delete(String(eventId)))

        // save it before awaiting the promise so that future requests that ask for same data share the promise
        hit = { expires: Date.now() + 1000, rows }
        eventTicketscache.set(String(eventId), hit)
    }

    res.json({
        message: "Event tickets fetched successfully",
        // only here do we await the data
        // if its the first request or request within 1s, it awaits the same promise
        // if the promise had already resolved by now, it gets the result almost instantly
        data: await hit.rows
    })
})
