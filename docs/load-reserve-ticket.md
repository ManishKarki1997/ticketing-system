**Machine:** AMD Ryzen AI 7 350 w/ Radeon 860M, 16 threads, 30 GB RAM, Linux
**Setup:** k6, one API instance and Postgres all on this machine, 30s per run

| Users | Req/s | p50 | p95 | Failed | Target met |
|---|---|---|---|---|---|
| 10 | 14 | 7.0ms | 10.1ms | 0.00% | ✅ |
| 100 | 103 | 8.3ms | 12.3ms | 0.00% | ✅ |
| 500 | 498 | 6.6ms | 19.9ms | 0.00% | ✅ |
| 1000 | 988 | 5.6ms | 24.1ms | 0.00% | ✅ |
| 2000 | 1957 | 5.5ms | 37.2ms | 0.00% | ✅ |
| 3000 | 2921 | 3.0ms | 48.7ms | 0.00% | ✅ |
| 5000 | 4584 | 2.7ms | 422.1ms | 0.00% | ✅ |
