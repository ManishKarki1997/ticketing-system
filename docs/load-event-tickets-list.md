**Machine:** AMD Ryzen AI 7 350 w/ Radeon 860M, 16 threads, 30 GB RAM, Linux
**Setup:** k6, one API instance and Postgres all on this machine, 30s per run

<!-- BEFORE | no cache -->
| Users | Req/s | p50 | p95 | Failed | Target met |
|---|---|---|---|---|---|
| 10 | 2 | 8.0ms | 10.8ms | 0.00% | ✅ |
| 100 | 17 | 7.0ms | 8.7ms | 0.00% | ✅ |
| 500 | 86 | 5.6ms | 8.1ms | 0.00% | ✅ |
| 1000 | 171 | 5.0ms | 8.3ms | 0.00% | ✅ |
| 2000 | 342 | 5.5ms | 11.8ms | 0.00% | ✅ |
| 3000 | 513 | 6.1ms | 12.2ms | 0.00% | ✅ |
| 5000 | 853 | 15.8ms | 62.8ms | 0.00% | ✅ |
| 10000 | 817 | 2085.1ms | 14767.7ms | 58.28% | ❌ |


<!-- AFTER | in-memory cache (with request coalescing) -->
<!-- Much better improvement, but the catch is of course there's a 1 second stale data -->
<!-- May be acceptable since on the frontend, its doing short-polling every 5seconds  -->
<!-- Plus, the backend will do checks for reserved/booked tickets on the booking route -->
| Users | Req/s | p50 | p95 | Failed | Target met |
|---|---|---|---|---|---|
| 10 | 2 | 4.0ms | 8.9ms | 0.00% | ✅ |
| 100 | 17 | 3.1ms | 6.4ms | 0.00% | ✅ |
| 500 | 86 | 2.2ms | 3.5ms | 0.00% | ✅ |
| 1000 | 171 | 1.8ms | 3.6ms | 0.00% | ✅ |
| 2000 | 343 | 1.6ms | 3.9ms | 0.00% | ✅ |
| 3000 | 514 | 1.8ms | 5.2ms | 0.00% | ✅ |
| 5000 | 856 | 1.9ms | 6.8ms | 0.00% | ✅ |
| 10000 | 1711 | 2.7ms | 24.3ms | 0.00% | ✅ |

