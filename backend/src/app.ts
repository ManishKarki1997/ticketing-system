import { config } from "dotenv";
import express, { Response } from "express";
import helmet from "helmet";
import compression from "compression";
import cors from "cors";

config();

const app = express();
const port = process.env.PORT || 8080;

app.use(helmet());
app.use(express.json());
app.use(compression());
app.use(cors({
  methods: ["GET"],
  allowedHeaders: ["Content-Type", "Authorization"],
  optionsSuccessStatus: 200,
}));


app.get("/", (_, res: Response) => {
  res.send("API running")
})

app.listen(port, () => {
  console.log(
    `Server running on port ${port}`
  );
});
