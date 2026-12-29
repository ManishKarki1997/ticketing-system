import { Request, Response, Router } from 'express'
import { pool } from '../db/db'

export const usersRouter = Router()

usersRouter.get("/random", async (req: Request, res: Response) => {
    const { rows } = await pool.query(`
        SELECT id, name, email
        FROM users
        ORDER BY RANDOM()
        LIMIT 1
    `)

    const user = rows[0]

    return res.json({
        message: "User fetched successfully",
        data: user
    })
})