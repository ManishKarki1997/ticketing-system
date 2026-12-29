**Machine:** AMD Ryzen AI 7 350 w/ Radeon 860M, 16 threads, 30 GB RAM, Linux
**Setup:** k6, one API instance and Postgres all on this machine, 30s per run

| Users | Req/s | p50 | p95 | Failed | Target met |
|---|---|---|---|---|---|
| 10 | 10 | 2.6ms | 3.2ms | 0.00% | ✅ |
| 100 | 100 | 3.5ms | 8.0ms | 0.00% | ✅ |
| 500 | 496 | 3.3ms | 14.8ms | 0.00% | ✅ |
| 1000 | 987 | 2.3ms | 23.8ms | 0.00% | ✅ |
| 2000 | 1968 | 2.8ms | 35.1ms | 0.00% | ✅ |
| 3000 | 2926 | 2.1ms | 49.0ms | 0.00% | ✅ |
| 5000 | 4817 | 2.1ms | 104.1ms | 0.00% | ✅ |
| 10000 | 9546 | 2.4ms | 121.4ms | 0.00% | ✅ |
| 20000 | 13682 | 371.0ms | 671.7ms | 0.00% | ❌ |
| 30000 | 1636 | 0.0ms | 48679.2ms | 89.63% | ❌ |
