import compression from "compression";
import cors from "cors";
import { config } from "dotenv";
import express, { type Response, ErrorRequestHandler } from "express";
import { pool } from "./db/db";
import { eventsRouter } from "./routes/events";
import { bookingsRouter } from "./routes/bookings";
import { usersRouter } from "./routes/users";
import { HTTPError } from "./lib/error";

config();

const app = express();
const port = process.env.PORT || 5174;

app.use(express.json());
app.use(express.urlencoded({
  extended: true
}))
app.use(compression());
app.use(cors({
  methods: ["GET"],
  allowedHeaders: ["Content-Type", "Authorization"],
  optionsSuccessStatus: 200,
}));


app.get("/", (_, res: Response) => {
  res.send("API running")
})

app.get("/db-check", async (_, res: Response) => {
  await pool.query(`SELECT NOW()`)
  return res.json({
    message: "DB Running fine",
  })
})

app.use("/api/v1/events", eventsRouter)
app.use("/api/v1/bookings", bookingsRouter)
app.use("/api/v1/users", usersRouter)

const errorHandler: ErrorRequestHandler = (error, req, res, next) => {
  console.error(error);
  if (error instanceof HTTPError) {
    return res.status(error.status).json({ message: error?.message || "Something went wrong" });
  }

  if (res.headersSent) {
    return next(error);
  }

  res.status(500).json({ message: "Internal server error" });
};

app.use(errorHandler);

app.listen(port, () => {
  console.log(
    `Server running on port ${port}`
  );
});
