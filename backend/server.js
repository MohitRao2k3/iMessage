import express from "express";
import "dotenv/config";
import connectDB from "./lib/db.js";
import cors from "cors";
import { clerkMiddleware } from "@clerk/express";

const app = express();
const PORT = process.env.PORT;

app.use(express.json());
app.use(cors({allowOrigin: process.env.FRONTEND_URL, credentials: true}));
app.use(clerkMiddleware({ apiKey: process.env.CLERK_API_KEY }));


app.get("/home",(req,res)=>{
  res.json("all ok");
})

app.listen(PORT, () => {
  connectDB();
  console.log(`server is running on the port ${PORT} `);
});
