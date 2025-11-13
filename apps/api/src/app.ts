import express from "express";
import routes from "./routes/index"

const app = express();

app.use(express.json());

// Підключення маршрутів
app.use("/", routes);

// app.get("/ping", (_req, res) => {
//   res.json({ message: "pong" });
// });

export default app;
