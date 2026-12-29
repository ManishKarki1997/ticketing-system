// tests/load/tickets.js
import http from 'k6/http'
import { check, sleep } from 'k6'
import { tableRow } from './summary.js'

const BASE_URL = __ENV.BASE_URL || 'http://backend:5174/api/v1'
const VUS = Number(__ENV.VUS || 10)

export const options = {
    vus: VUS,
    duration: '30s',
    thresholds: {
        http_req_duration: ['p(95)<500'],
        http_req_failed: ['rate<0.01'],
        checks: ['rate>0.99'],
    },
}

//  pick one event
export function setup() {
    const event = http.get(`${BASE_URL}/events`).json('data.0')
    return { eventId: event.id }
}

export default function ({ eventId }) {
    // spread the first requests out, so users don't all arrive in the same instant
    if (__ITER === 0) sleep(Math.random() * 5)

    const res = http.get(`${BASE_URL}/events/${eventId}/tickets`, {
        headers: { 'Accept-Encoding': 'gzip' },
    })
    check(res, {
        'status is 200': (r) => r.status === 200,
        'has tickets': (r) => r.status === 200 && r.body.includes('ticket_label'),
    })
    sleep(5)
}

export const handleSummary = tableRow(VUS)