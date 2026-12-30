**Machine:** AMD Ryzen AI 7 350 w/ Radeon 860M, 16 threads, 30 GB RAM, Linux
**Setup:** k6, one API instance and Postgres all on this machine, 30s per run

| Users | Req/s | p50 | p95 | Failed | Target met |
|---|---|---|---|---|---|
| 10 | 13 | 9.4ms | 21.5ms | 0.00% | ✅ |
| 100 | 102 | 11.0ms | 20.7ms | 0.00% | ✅ |
| 500 | 494 | 10.6ms | 45.7ms | 0.00% | ✅ |
| 1000 | 985 | 4.6ms | 23.3ms | 0.00% | ✅ |
| 2000 | 1927 | 3.8ms | 135.1ms | 0.00% | ✅ |
| 3000 | 2877 | 3.7ms | 61.6ms | 0.00% | ✅ |
| 5000 | 4745 | 3.3ms | 65.3ms | 0.00% | ✅ |
| 10000 | 6082 | 516.6ms | 903.2ms | 0.00% | ❌ |
