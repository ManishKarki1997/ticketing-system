import { Pool } from 'pg'
import { ENV } from '../env'

export const pool = new Pool({
    host: ENV.POSTGRES_HOST,
    user: ENV.POSTGRES_USER,
    database: ENV.POSTGRES_DB,
    password: ENV.POSTGRES_PASSWORD,
    max: 20,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 2000,
    maxLifetimeSeconds: 60,
})

pool.on("error", err => {
    console.log("DB error ", err)
})
