import http from 'k6/http'
import { check, sleep } from 'k6'
import { tableRow } from './summary.js'

const VUS = Number(__ENV.VUS || 10)

const BASE_URL = `http://backend:5174/api/v1`

export const options = {
    vus: VUS,
    duration: "30s",
    thresholds: {
        http_req_duration: ['p(95)<500'],
        http_req_failed: ['rate<0.01'],
        checks: ['rate>0.99'],
    },
}

export default function () {
    const res = http.get(`${BASE_URL}/events`)
    check(res, {
        'status is 200': (r) => r.status === 200,
        'has events': (r) => r.body.includes('starts_at'),
    })
    sleep(1)
}


export const handleSummary = tableRow(VUS)