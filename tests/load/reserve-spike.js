
import http from 'k6/http'
import { Counter } from 'k6/metrics'

const BASE_URL = __ENV.BASE_URL || 'http://backend:5174/api/v1'
const VUS = Number(__ENV.VUS || 1000)

const reserved = new Counter('reserved') // got a ticket
const soldOut = new Counter('sold_out') // correctly told there are none left
const errors = new Counter('errors') // anything else: a server error or a timeout

export const options = {
    scenarios: {
        rush: { executor: 'per-vu-iterations', vus: VUS, iterations: 1 },
    },
    thresholds: {
        'http_req_duration{name:reserve}': ['p(95)<500'],
    },
}

// Runs once. Picks one concert and its GA tier, so everyone wants the same tickets.
export function setup() {
    const userId = http.get(`${BASE_URL}/users/random`).json('data.id')
    const eventId = http.get(`${BASE_URL}/events`).json('data.0.id')
    const tiers = http.get(`${BASE_URL}/events/${eventId}`).json('data.tiers')
    return { userId, eventId, tierId: tiers.find((t) => t.name === 'GA').id }
}

// when tickets go on sale and everyone clicks Reserve at the same moment, do we sell exactly the tickets we have, and how slow does it get?
export default function ({ userId, eventId, tierId }) {
    const res = http.post(
        `${BASE_URL}/bookings/reserve`,
        JSON.stringify({
            userId,
            eventId,
            idempotencyKey: `${__VU}-${Date.now()}`,
            items: [{ tierId, quantity: 1 }],
        }),
        { headers: { 'Content-Type': 'application/json' }, tags: { name: 'reserve' } },
    )

    if (res.status === 200 || res.status === 201) reserved.add(1)
    else if (res.status === 409) soldOut.add(1)
    else errors.add(1)
}


export function handleSummary({ metrics }) {
    const count = (name) => metrics[name]?.values.count ?? 0
    const p95 = metrics['http_req_duration{name:reserve}'].values['p(95)']
    return {
        stdout: `| ${VUS} | ${count('reserved')} | ${count('sold_out')} | ${count('errors')} | ${p95.toFixed(1)}ms |\n`,
    }
}
