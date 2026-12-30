#!/bin/bash
# usage: ./tests/load/run.sh events
mkdir -p docs
OUT="docs/load-$1.md"

CPU=$(lscpu | sed -n 's/^Model name: *//p' | head -1)
RAM=$(awk '/MemTotal/ {printf "%.0f GB", $2/1048576}' /proc/meminfo)

# header is written once, rows are appended below
{
    echo "**Machine:** $CPU, $(nproc) threads, $RAM RAM, $(uname -s)"
    echo "**Setup:** k6, one API instance and Postgres all on this machine, 30s per run"
    echo ""
    echo "| Users | Req/s | p50 | p95 | Failed | Target met |"
    echo "|---|---|---|---|---|---|"
} > "$OUT"

for VUS in 10 100 500 1000 2000 3000 5000 10000; do
    if [ -n "$RESEED" ]; then
        echo "Reseeding..."
        docker compose exec -T backend bun run seed > /dev/null
    fi
    echo "Running $1 with $VUS users..."
    docker compose run --rm -T k6 run --quiet -e VUS=$VUS "/scripts/$1.js" >> "$OUT"
    sleep 5
done

cat "$OUT"