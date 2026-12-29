import { Request, Response, Router } from 'express'
import { pool } from '../db/db';

export const eventsRouter = Router()
const PAGE_SIZE = 10;

eventsRouter.get("/", async (req: Request, res: Response) => {
    const cursor = typeof req.query.cursor === 'string' ? JSON.parse(req.query.cursor) : null;
    const startsAt = cursor?.startsAt ?? null;
    const id = cursor?.id ?? null;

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