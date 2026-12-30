

import http from 'k6/http'
import { check, sleep } from 'k6'
import { tableRow } from './summary.js'

const BASE_URL = __ENV.BASE_URL || 'http://backend:5174/api/v1'
const VUS = Number(__ENV.VUS || 10)

http.setResponseCallback(http.expectedStatuses(200, 201, 409))

export const options = {
    vus: VUS,
    duration: '30s',
    setupTimeout: '2m',
    thresholds: {
        'http_req_duration{name:reserve}': ['p(95)<500'],
        http_req_failed: ['rate<0.01'],
        checks: ['rate>0.99'],
    },
}

export function setup() {
    // grab a random user id
    const userId = http.get(`${BASE_URL}/users/random`).json('data.id')

    const targets = []
    let url = `${BASE_URL}/events`

    while (url) {
        const page = http.get(url).json()
        for (const event of page.data) {
            const tiers = http.get(`${BASE_URL}/events/${event.id}`).json('data.tiers')
            targets.push({ eventId: event.id, tierId: tiers.find((t) => t.name === 'GA').id })
        }

        const next = page.nextCursor
        url = next && `${BASE_URL}/events?startsAt=${encodeURIComponent(next.startsAt)}&id=${next.id}`
    }
    return { userId, targets }
}

// testing: when many people buy tickets for different events, is the reserve ticket still fast enough? (p95 < 500ms)?
export default function ({ userId, targets }) {
    // grabs a random eventId and tierId from the setup function above
    const { eventId, tierId } = targets[Math.floor(Math.random() * targets.length)]

    // makes a reservation for that event and tier
    const res = http.post(
        `${BASE_URL}/bookings/reserve`,
        JSON.stringify({
            userId,
            eventId,
            idempotencyKey: `${__VU}-${__ITER}-${Date.now()}`,
            items: [{ tierId, quantity: 1 }],
        }),
        {
            headers: { 'Content-Type': 'application/json' },
            tags: { name: 'reserve' },
        },
    )

    // 409 is the ticket sold out case
    check(res, { 'reserved or sold out': (r) => [200, 201, 409].includes(r.status) })
    sleep(1)
}

export const handleSummary = tableRow(VUS, 'http_req_duration{name:reserve}')
