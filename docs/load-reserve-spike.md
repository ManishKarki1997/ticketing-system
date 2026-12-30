**Machine:** AMD Ryzen AI 7 350 w/ Radeon 860M, 16 threads, 30 GB RAM, Linux
**Setup:** every user clicks Reserve once, at the same moment, for the same 600 tickets

| Users | Reserved | Sold out | Errors | p95 |
|---|---|---|---|---|
| 10 | 10 | 0 | 0 | 13.3ms |
| 100 | 100 | 0 | 0 | 29.8ms |
| 500 | 500 | 0 | 0 | 94.3ms |
| 1000 | 600 | 400 | 0 | 137.3ms |
| 2000 | 600 | 1400 | 0 | 244.1ms |
| 3000 | 600 | 2400 | 0 | 320.0ms |