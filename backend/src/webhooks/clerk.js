import express from "express";
import User from "../models/user.js";
import { verifyWebhook } from "@clerk/backend/webhooks";

const router = express.Router();

// router.post("/", async (req, res) => {
//   try {
//     const signingSecret = process.env.CLERK_WEBHOOK_SIGNING_SECRET;
//     if (!signingSecret) {
//       res.status(503).json({ message: "Webhook secret is not provided" });
//       return;
//     }

//     // clerk's verifier expects a Web Request with the raw body; express.raw gives a Buffer.
//     const payload = Buffer.isBuffer(req.body) ? req.body.toString("utf8") : String(req.body);
//     const request = new Request("http://internal/webhooks/clerk", {
//       method: "POST",
//       headers: new Headers(req.headers),
//       body: payload,
//     });

//     // throws if the signature is wrong or the body was tampered with; only then do we trust evt.
//     const evt = await verifyWebhook(request, { signingSecret });

//     if (evt.type === "user.created" || evt.type === "user.updated") {
//       const u = evt.data;

//       const email =
//         u.email_addresses?.find((e) => e.id === u.primary_email_address_id)?.email_address ??
//         u.email_addresses?.[0]?.email_address;

//       const fullName =
//         [u.first_name, u.last_name].filter(Boolean).join(" ") || u.username || email?.split("@")[0];

//       await User.findOneAndUpdate(
//         { clerkId: u.id },
//         { clerkId: u.id, email, fullName, profilePic: u.image_url },
//         { new: true, upsert: true, setDefaultsOnInsert: true },
//       );
//     }

//     if (evt.type === "user.deleted") {
//       if (evt.data.id) await User.findOneAndDelete({ clerkId: evt.data.id });
//     }

//     res.status(200).json({ received: true });
//   } catch (error) {
//     console.error("Error in Clerk webhook:", error);
//     res.status(400).json({ message: "Webhook verification failed" });
//   }
// });


router.post("/", async (req, res) => {
  let evt;

  // Step 1: Verify webhook
  try {
    const signingSecret = process.env.CLERK_WEBHOOK_SIGNING_SECRET;

    if (!signingSecret) {
      console.error("Webhook signing secret missing");
      return res.status(503).json({ message: "Missing webhook secret" });
    }

    console.log("Webhook received");
    console.log("Is raw Buffer:", Buffer.isBuffer(req.body));

    const payload = Buffer.isBuffer(req.body)
      ? req.body.toString("utf8")
      : String(req.body);

    const request = new Request("http://internal/webhooks/clerk", {
      method: "POST",
      headers: new Headers(req.headers),
      body: payload,
    });

    evt = await verifyWebhook(request, { signingSecret });

    console.log("Webhook verified:", evt.type);

  } catch (error) {
    console.error("VERIFICATION ERROR:", error);
    return res.status(400).json({
      message: "Webhook verification failed",
      error: error.message
    });
  }

  // Step 2: Process verified event
  try {
    if (evt.type === "user.created" || evt.type === "user.updated") {
      const u = evt.data;

      const email =
        u.email_addresses?.find(
          (e) => e.id === u.primary_email_address_id
        )?.email_address ??
        u.email_addresses?.[0]?.email_address;

      const fullName =
        [u.first_name, u.last_name].filter(Boolean).join(" ") ||
        u.username ||
        email?.split("@")[0];

      if (!email || !fullName) {
        throw new Error("Missing email or full name");
      }

      const user = await User.findOneAndUpdate(
        { clerkId: u.id },
        {
          $set: {
            email,
            fullName,
            profilePic: u.image_url || ""
          },
          $setOnInsert: {
            clerkId: u.id
          }
        },
        {
          new: true,
          upsert: true,
          runValidators: true
        }
      );

      console.log("USER SAVED SUCCESSFULLY:", user._id);
    }

    if (evt.type === "user.deleted") {
      if (evt.data.id) {
        await User.findOneAndDelete({ clerkId: evt.data.id });
        console.log("USER DELETED:", evt.data.id);
      }
    }

    return res.status(200).json({ received: true });

  } catch (error) {
    console.error("DATABASE/PROCESSING ERROR:", error);
    return res.status(500).json({
      message: "Webhook processing failed",
      error: error.message
    });
  }
});


export default router;