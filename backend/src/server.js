import express from "express";
import cors from "cors";
import "dotenv/config";
import connectDB from "./lib/db.js";
import job from "./lib/cron.js";
import clerkWebhook from "./webhooks/clerk.js";
import authRoutes from "./routes/authRoutes.js";

import fs from "fs"
import path from "path"

import { clerkMiddleware } from "@clerk/express";

const app = express();
const PORT = process.env.PORT;

// its important you dont parse the webhook event date, it should be in raw format, otherwise the signature will not match
app.use("/api/webhooks/clerk",express.raw({type: "application/json"}), clerkWebhook);

app.use(express.json());
app.use(cors({origin: process.env.FRONTEND_URL, credentials: true}));
app.use(clerkMiddleware({ apiKey: process.env.CLERK_API_KEY }));

const publicDir = path.join(process.cwd(), "public");


app.get("/health",(req,res)=>{
  res.json("all ok");
})

app.use("/api/auth",authRoutes);

// if the public directory exists, server the static files
// this is for production build
if(fs.existsSync(publicDir)){
  app.use(express.static(publicDir));

  app.get("/{*any}",(req,res,next)=>{
    res.sendFile(path.join(publicDir, "index.html"),(err)=>{
      if(err){
        next(err);
      }
    });
  });
}

app.listen(PORT, () => {
  connectDB();
  console.log(`server is running on the port ${PORT} `);
  if(process.env.NODE_ENV === "production"){
    job.start();
  }
});
