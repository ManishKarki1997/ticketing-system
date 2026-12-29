// ai written
// prints one markdown row per run: users | req/s | p50 | p95 | failed | target met
export function tableRow(vus, metric = 'http_req_duration') {
    return (data) => {
        const time = data.metrics[metric].values
        const reqs = data.metrics.http_reqs.values
        const failed = data.metrics.http_req_failed.values.rate
        const ms = (n) => `${n.toFixed(1)}ms`

        const cells = [
            vus,
            reqs.rate.toFixed(0),
            ms(time.med),
            ms(time['p(95)']),
            `${(failed * 100).toFixed(2)}%`,
            time['p(95)'] < 500 && failed < 0.01 ? '✅' : '❌',
        ]
        return { stdout: `| ${cells.join(' | ')} |\n` }
    }
}