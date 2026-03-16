import express from "express";
import cors from "cors";
import dotenv from "dotenv";

dotenv.config();

const routes = require("./routes").default;

const app = express();
const port = process.env.PORT || 8000;

app.use(cors());
app.use(express.json());

app.use("/api", routes);

app.listen(port, () => {
  console.log(`Server running on port ${port}`);
});
