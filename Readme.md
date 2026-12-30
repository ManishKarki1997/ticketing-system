The app is a small ticket booking system. You can see a list of events, open their details and see all the seats, reserve some tickets and pay for them (the payment is simulated).

The main focus of  this project is one thing: two people should never be able to book the same ticket, even if both of them click at the exact same moment. The UI is kept simple.

Stack: React (Vite, Tanstack Query, Tailwind) , Typescript, Node.js, Express, PostgreSQL. I have used raw sql rather than an ORM like drizzle so that reading the queries are clear.

### Running the project
Please make sure you have Docker installed
1. Create a .env file in the root folder
```bash
 POSTGRES_USER=ticketer
 POSTGRES_PASSWORD=ticketer
 POSTGRES_DB=ticketer
 DRIZZLE_MASTERPASS=ticketer
```


2. Start the system with 
 ```bash
 docker compose up --build
 ```

 Keep it running, and open a second terminal in the same folder for the next step.

3. Create the tables then seed them

```bash
docker compose exec -T db sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB"' < backend/src/db/schema.sql
docker compose exec backend npm run seed
```

4. Open http://localhost:5173/events

The seed creates 10k users and 100 events. Each event has 760 tickets (40 VIP, 120 Front Row and 600 GA) so there are 76k tickets in total

There is no login, the app picks a random user the first time and saves it to local storage. If you run the seed again, please clear the local storage otherwise that user might not exist in the database anymore so reservation might fail.

If you want to look at the data, Drizzle Studio is running at http://localhost:4983 (the password is DRIZZLE_MASTERPASS). Add a connection with 
```bash
postgresql://ticketer:ticketer@db:5432/ticketer
```

### Assumptions
The assignment is open-ended so I made some assumptions.
- The user chooses the tier and quantity of tickets for an event and the system assigns them the seats. The user cannot manually choose the exact seats. The seat grid is just for viewing which seats are available/reserved/booked.
- One booking can have tickets from more than one tier, like 2VIP, 1GA and 1FR
- It's all tickets or nothing. If a person reserves 4 tickets but there are only 3 tickets, we don't reserve any. 
- Reserved tickets are held for 10 minutes. If the user fails to make payment within that time, the ticket is available again.

### How it works
![Architecture](docs/architecture.png)

A ticket's lifecycle

| From      | Event                     | To        |
| --------- | ------------------------- | --------- |
| available | user reserves it          | reserved  |
| reserved  | payment completed on time | booked    |
| reserved  | payment fails             | available |
| reserved  | 10 mins passed            | available |

One booking can have many tickets but the total amount, payment status and the idempotency key belong to the booking and not to each ticket.

| Endpoint                       | Function                                    |
| ------------------------------ | ------------------------------------------- |
| GET /api/v1/events             | list of events with cursor based pagination |
| GET /api/v1/events/:id         | event detail with its tiers and prices      |
| GET /api/v1/events/:id/tickets | tickets for the event with their status     |
| POST /api/v1/bookings/reserve  | reserve tickets for the event               |
| GET /api/v1/bookings/:id       | booking details                             |
| POST /api/v1/bookings/:id/pay  | payment for the booking                     |


### How double booking is prevented
The problem is when a ticket is available but two or more people are trying to claim it. If we first check that the ticket is free and only then claim it, both Person A's and Person B's requests can see it as free before either of them has claimed it. Then both of them claim it, and both think that they got the ticket.

1. Lock the rows during the check
```sql
SELECT * FROM tickets
WHERE tier_id = $1
  AND (status = 'available'
       OR (status = 'reserved' AND reserved_until < now()))
ORDER BY label
LIMIT $2
FOR UPDATE SKIP LOCKED
```

**FOR UPDATE** locks the ticket that person A picked so that no other requests take it until A's transaction is complete. **SKIP LOCKED** means that if some tickets were already locked by another person, don't wait for them and instead move on to see if next tickets are available. So, if 1000 people want the GA tickets at the same time, they all get different tickets (provided they're available) and don't stand in a queue for the same rows.
If we have fewer tickets available than the user asked for, the whole transaction is rolled back, including the booking row.

2. Reservation Expires

When a hold for the tickets expires, we don't make any changes in the database. The rows still say **reserved** but **reserved_until** is in the past so the select query treats those rows as free. This way, we don't need any CRON jobs or a TTL feature like Redis to clean them up. We do need to be careful to use the same reservation expiry checks everywhere we're reading the tickets status though. It always uses the database's **now()** so that everything is compared with the DB's timestamps. 

3. Payment

Booking payment is done in three steps - 
- a. We change the booking's status from **pending** to **processing** only if the status is still **pending** and the hold is still active.
- b. Complete the payment (in our system its a fake payment that just resolves within 1 second and is either success/failure). In a real system payment is done via third party payment provider and we only know the outcome through the webhooks they send into our system (more on this later)
- c. In a single transaction, mark the tickets as booked and the booking as confirmed but only if the hold on the booking is the current user's and the tickets' **reserved_until** has not expired

If someone clicks on Pay multiple times, all requests try step a. The first request changes the row from pending to processing however subsequent requests find that the status is NOT pending now so they stop there. This way, the user is not charged twice. 

The system doesn't open transaction during the payment since the payment takes a second or two and we'd be holding the connection for no reason. Plus, the rollback cannot give the money back to the card anyway. 

If the user's claim to the tickets expire while the payment is still going on, the money is charged on their accounts but the ticket may already belong to another user. In that case, the booking's status becomes **refund_required**. In a real system we could have a cron job running with set interval that checks for rows with that status and fire off background jobs that refund the user automatically. 

4. Same request sent twice

Locking the rows protects the user from each other however it doesn't protect the user from sending the same reserve request twice. We are disabling the Reserve button on the frontend, but that is not completely reliable. For example, the user's connection might drop just after the tickets were reserved. They see an error message and hit Reserve again, and now they would be holding twice as many tickets. To solve this, the frontend sends an idempotency key with every reserve request. There is a UNIQUE(user_id, idempotency_key) constraint on the database as well. If the same key comes again, the API returns the booking which was already created. A new idempotency key is only created whenever the user changes the quantity or completes a successful reserve (in case they want to reserve again).

### Decisions and Trade-offs

1. Postgres only and no Redis

My first thought process was to keep the holds on tickets in Redis with a TTL as it expires the key by itself and I wouldn't have to manage anything. It would work but then i'd have two systems that have to agree with each other and keeping them in sync might be a hassle. For example, the key might expire just after i check for it in Redis but before I write it to Postgres. With a **reserved_until** column in Postgres, checking the hold and booking the ticket can happen in one query. It means more work for Postgres but less chance of conflicts. 

2. One row per ticket and not a counter for each tier

A counter like **vip_left** = 38 is simpler but then everyone would have to update the same row and we also cannot determine who has a particular seat. The downside is more rows but Postgres should be able to handle it just fine. 

3. The system chooses the seat

This avoids the fights over the same seat. The reasoning is if user chooses 3 VIP, 2GA and 2FR, but suppose  1GA and 1FR are already booked by another user, do we continue with 3VIP and one of each GA and FR? If we let the system decide the user could at least have better odds of getting all tiers of seats. The downside is of course the user cannot choose their own seats. To support that, I would lock those exact same rows and if any one of them is gone, we reserve nothing and tell the user which ones were already taken by someone else.

4. Polling every 5 seconds instead of Websockets or SSE

The grid can be a few seconds old and this should be fine because the reserve Api already checks the real data anyways. Polling has an advantage here that when a hold expires, nothing in the database changes and since there is no event to push to the user, the next polling request picks up the updated seats. Having Websockets would mean having bi-directional connection endpoint throughout the user session and if there are 50k concurrent users, its just one more resource we have to be careful of. The sockets might die off any moment (due to spotty internet or server overload) and we'd need to take those into account. SSE only has uni-directional connection but the server still has to manage the users' connections and send data to them appropriately. 

5. Caching event seat list in memory for 1 second

This one came up while I was doing basic load testing. I'll explain it in a section later.

6. Fake payment

The assignment says to only simulate the payment so the booking's pay endpoint does everything together. It marks the booking as **processing**, waits for the fake payment and then saves the result. With real third party providers like Stripe, it would be divided into two parts - 

Part 1: The user clicks Pay. Our backend marks the booking as **processing**, creates the payment intent with the provider and the user pays on the provider's side

Part 2:  The provider calls our webhook to tell us the result and only then we mark the tickets as booked. We do not trust the frontend to send the payment outcome since anyone can send that request. The user could close the tab just after paying and the webhook will still hit our backend.
Webhooks have their own issues. If our backend asks the provider to create a payment, but the connection drops and it retries again, I would send the booking_id as an idempotency key so that the provider gives the same payment back and the user is not charged twice. When multiple webhooks arrive into our system, as of right now, if the tickets are already booked, its tickets would not be updated and a good booking would be marked as refund_required by mistake. To fix this, I would lock the booking and check that it's still in processing and ignore the webhook if it's not.

7. Timezones

Event times are stored as timestamptz, which is an exact moment in time, together with the timezone name of the venue, like America/New_York. I stored the name and not the offset because the offset changes with daylight saving time. The UI shows the time in the user's own timezone. 


### Load Testing
I used k6. The scripts are in tests/load and the results are in docs. I used AI to help me write the scripts and to print the results as a formatted table. The tests were run in my laptop AMD Ryzen AI 7 350 with 32 GB RAM, single Api instance and Postgres. 

1. Reservation, spread over many concerts

| Users | Req/s | p50    | p95    | Failed | Target met |
| ----- | ----- | ------ | ------ | ------ | ---------- |
| 10    | 13    | 9.4ms  | 21.5ms | 0.00%  | ✅          |
| 100   | 102   | 11.0ms | 20.7ms | 0.00%  | ✅          |
| 500   | 494   | 10.6ms | 45.7ms | 0.00%  | ✅          |
| 1000  | 985   | 4.6ms  | 23.3ms | 0.00%  | ✅          |

I ran it with more users too, but from around 2000 users the tickets started to run out, so I did not include those results.

2. Reserving the same 600 tickets at the same time

| Users | Reserved | Sold Out | Errors | P95     |
| ----- | -------- | -------- | ------ | ------- |
| 10    | 10       | 0        | 0      | 13.3ms  |
| 100   | 100      | 0        | 0      | 29.8ms  |
| 1000  | 600      | 400      | 0      | 137.3ms |
| 2000  | 600      | 1400     | 0      | 244.1ms |
| 3000  | 600      | 2400     | 0      | 320.0ms |

This is the result I cared about the most. It never goes above the 600 reserved since 600 is the number of GA tickets we have for an event (600 is a completely arbitrary number)

3. Listing the event tickets

Every user asks for the event tickets every 5 seconds

| Users | p95 before cache | Failed Before | p95 with cache | Failed with cache |
| ----- | ---------------- | ------------- | -------------- | ----------------- |
| 5000  | 62.8ms           | 0%            | 6.8ms          | 0%                |
| 10000 | 14.7s            | 58%           | 24.3ms         | 0%                |

At 10k users, it was failing. So i added a one second in-memory cache.

**Caching for 1 second**

10k people were viewing the same event detail so postgres was running the same query and sending the same 760 seats again and again. I tried keeping the result in memory for just 1 second so everyone who asks within that second gets the same result. It drastically improved the p95 and failed rate. The caveat is of course the data is stale for one second which might be acceptable.

**Request Coalescing**

Caching improved the performance however it still has one issue. When the 1 second is over, the cache becomes empty for a short moment. If 100 requests come in exactly that moment, all 100 will see that the cache is empty and make a db call for the data and overload the db. To solve this, we don't store the db rows in the cache, rather the promise of the query. 

```js
// no await here
const rows = pool.query(LIST_EVENT_TICKETS_SQL, [eventId]).then(r => r.rows) 

eventTicketscache.set(eventId, { expires: Date.now() + 1000, rows })
```

The first request starts the query and puts its promise in the cache immediately, before the query is finished. The other 99 requests find that promise in the cache and simply wait for it. So, it doesn't matter if its 10 or 1000s of people viewing an event, its always 1 query per second on the backend. If the query fails, we simply remove that promise from the cache so that the next request can try again.
If we later on add other api instances by using load balancer for example, each instance will have their own in-memory cache, so its 6 queries per second not 1. We could also introduce a distributed cache in Redis if needed.


### Scaling the system
These parts are not implemented but here is how I would do it

#### 50,000 concurrent users
50k users may not necessarily mean 50k requests per second as most of them would be just looking at the page. 
- **Watching seats** 50k people asking every 5 seconds for event tickets/seats is 10k requests per second. One instance handled 10k viewers in my test (at around 1700 req/s after cache) so I would start with around 6 or 7 instances behind a load balancer, which leaves some room if one goes down.
- **Reserving** If all 50k people click Reserve within one minute, it is around 830 per second. One instance did 985 per second on my laptop with p95 of 23ms.

The API does not keep any important state in memory, except the one second cache so adding more instances is easy. All of them share the same Postgres database so that is the part which will reach its limit first. I would do these in order

- Watch the number of database connections

Each Api instance opens upto 20 connections, so with many instances, I would put a connection pooler like PgBouncer in between.

- Add a waiting room for big events

If all 50k people click in the same few seconds, one database cannot handle it well. It is better to only let in a few number of requests in at a time and put the rest in a queue. Then everyone gets their turn eventually.

- Add a read replica if reading becomes the problem

A read replica of the main database would serve requests in the event pages. The replica is seconds behind the main database but it is fine for showing events but not for deciding if a ticket is free. Reserve and payment logic would still run against the main database. A distributed cache would already solve most of the reads problem so the main database is mostly busy with reserving and paying and a replica wouldn't help with those.

For events with say 80,000+ seats, the current tickets grid in the event detail would not hold up. A measly 760 tickets size up to 152kB per request uncompressed. With compression its 9.2kB.  That might be fine for now as each viewer uses only around 6MB in an hour. But, with 80k seats, around 16MB per request, or around 1MB compressed. Asking every 5 seconds is around 700MB in an hour for a single viewer, and the browser would have to draw 80k seats. 

Instead, for bigger events, I would first show how many tickets are left in each tier, which is a very small response. The seats would be divided into sections, like Block A, Block B and we would only load the section the user chooses to view. Reservation logic would not change with this approach. We would need a new column in the **tickets** table called **section** though.

### p95 under 500ms
The reserve request takes around 23ms (p95) in my test, so for a real user, most of the time will be the distance. From kathmandu to a server in the US, one trip there and back can take around 250ms. That still fits in 500ms but only if we make a single trip.

- Avoid extra trips

Right now the frontend and the API are on different addresses, so the browser first asks for permission (CORS preflight) before the reserve request, which is one more trip. In production, I would serve both from the same domain.

- Keep the servers near the user

All the bookings go to one region, so I would choose the region where most of the users are. Someone very far away will always be a bit slower.

- Don't let the requests wait in a line

With 10k users, the p95 of reserving went up to 903ms in my test. If the API is the busy part, adding more instances would help. But if Postgres is the busy part, more instances would only send more work to it. Instead, adding a waiting room would help because it limits how many people can reach the database at the same time.

- Reserving never waits for the payment

A payment can take multiple seconds. The reserve request only holds the ticket and replies, so it stays fast and gives the database connection back quickly.

### 99.99% Availability
99.99% means only around 53 minutes of downtime in a whole year.
For this, the idea is to never have only one of anything.

- **API**

run at least two instances, in different data centers of the same region. The load balancer keeps checking them and if one stops answering, it sends the user to the other one. 

- **Database**

Keep a second standby copy which gets every write before we tell the user that it is saved. If the main one dies, the standby takes its place automatically. Managed databases like AWS RDS with Multi-AZ already does this

- **Region Down**

We need one more copy of the database in another region. The copy could be a little behind because its far away. If we switch to it, the last few seconds of bookings could be missing and those tickets could be sold again. We could check with the payment provider's records before opening the event sale again. With multi region approach though, we need to make sure only one region processes the booking.


### Testing
The tests are in `backend/tests` and use `vitest`. While the app is running, run 

```bash
docker compose exec backend npm test
```

They send real requests to the running API and use the real database, instead of mocking the database since that would defeat the purpose as we're trying to test the locks and unique constraints.

I only wrote tests for the cases which are the most serious and which we cannot check, as easily, by clicking around in the browser.

- 100 people try to reserve the last ticket at the same time, only one of them gets it
- the same reserve request is sent 10 times, and only one booking is created. 
- pay is clicked 5 times at the same time, and only one request goes through to the payment

Every run creates its own user and events and deletes them so that the seeded data is not changed.

To make sure that the test really works, I removed FOR UPDATE SKIP LOCKED in bookings.ts and ran it again. This time 18 people got the same ticket, and the test failed with "AssertionError: expected [ …(18) ] to have a length of 1 but got 18".

### Known Limitations
- If the server crashes in the middle of payment, the booking stays in **processing**. The ticket becomes free again after 10 minutes. In production, a background job would check whether there are rows that need refunds, check with payment provider  and provide refund accordingly.
- There is no limit on how many tickets a user can reserve so one person could theoretically reserve and book all tickets for an event. We could add a limit per user.