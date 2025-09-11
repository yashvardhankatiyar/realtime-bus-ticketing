// server.js
import dotenv from "dotenv";
dotenv.config();

import express from "express";
import cors from "cors";
import http from "http";
import { Server } from "socket.io";

// ✅ Import DB + models
import sequelize from "./db.js";
import { Trip, Seat, Booking } from "./models/index.js";
import redis from "./redisClient.js";

const app = express();

// ✅ Apply CORS first
app.use(
  cors({
    origin: [
      "http://localhost:5173", // Vite dev
      "http://localhost:3000", // React dev
      "https://realtime-bus-ticketing-2.onrender.com", // deployed frontend
    ],
    methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
    credentials: true,
  })
);

// ✅ JSON parser after CORS
app.use(express.json());

// ✅ Create HTTP + Socket.IO server
const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: [
      "http://localhost:5173",
      "http://localhost:3000",
      "https://realtime-bus-ticketing-2.onrender.com",
    ],
    methods: ["GET", "POST"],
    credentials: true,
  },
});

// 🔽 You can start defining your routes below this line (luasha)

// Load Lua script (optional)
let luaSha = null;
(async () => {
  try {
    const script = fs.readFileSync("./holds.lua", "utf8");
    luaSha = await redis.script("load", script);
    console.log("Lua script loaded, sha:", luaSha);
  } catch (err) {
    console.warn("Could not load holds.lua — will use JS fallback for holds.", err?.message || err);
    luaSha = null;
  }
})();

// DB connection test
sequelize
  .authenticate()
  .then(() => console.log("✅ Database connected"))
  .catch((err) => console.error("❌ DB connection error:", err));

// ---------------- Helpers ----------------

// Redis key for trip seats
const seatsKey = (tripId) => `trip:${tripId}:seats`;

// Convert redis.hgetall result (flat object) -> array of seat objects
async function getSeatsFromRedis(tripId) {
  const key = seatsKey(tripId);
  const data = await redis.hgetall(key);
  // If empty, returns {}
  if (!data || Object.keys(data).length === 0) return [];
  return Object.entries(data).map(([id, json]) => {
    try {
      return { id, ...(JSON.parse(json) || {}) };
    } catch (e) {
      // In case stored value is plain string, return limited info
      return { id, status: json };
    }
  });
}

// Atomic hold using Lua if available, else JS fallback
// Lua should accept (1) tripKey (or tripId) and ARGV: seatIdsJson, holderId, ttl
async function holdSeatsAtomic(tripId, seatIds, holderId, ttlSeconds) {
  const key = seatsKey(tripId);

  if (luaSha) {
    try {
      // If your Lua expects the key as the first key and args after:
      // (update this call to match your holds.lua signature)
      const result = await redis.evalsha(luaSha, 1, key, JSON.stringify(seatIds), holderId, ttlSeconds);
      // Lua expected to return 1 for success, 0 for fail (or array details). Keep same semantics.
      return result;
    } catch (err) {
      console.warn("evalsha failed, falling back to JS hold. Err:", err.message || err);
      // fall through to JS fallback
    }
  }

  // JS fallback (not fully atomic across other clients but reasonable for dev/testing)
  // We'll fetch all seats, verify they are available, then multi.hset them to held
  const current = await redis.hmget(key, ...seatIds);
  for (let i = 0; i < seatIds.length; i++) {
    const raw = current[i];
    if (!raw) return 0;
    let parsed;
    try {
      parsed = JSON.parse(raw);
    } catch {
      return 0;
    }
    if (parsed.status !== "available") return 0;
  }

  const multi = redis.multi();
  const now = Date.now();
  const expiresAt = ttlSeconds ? now + ttlSeconds * 1000 : null;

  for (let i = 0; i < seatIds.length; i++) {
    const seatId = seatIds[i];
    const raw = current[i];
    const parsed = JSON.parse(raw);
    const newVal = {
      ...parsed,
      status: "held",
      holderId,
      holdExpiresAt: expiresAt,
    };
    multi.hset(key, seatId, JSON.stringify(newVal));
  }

  await multi.exec();
  return 1;
}

// Purchase flow (validate held seats -> mark sold -> create Booking)
async function purchaseSeatsFlow(tripId, seatIds, holderId, buyerEmail) {
  const key = seatsKey(tripId);

  // Get current states
  const current = await redis.hmget(key, ...seatIds);

  for (let i = 0; i < seatIds.length; i++) {
    const raw = current[i];
    if (!raw) throw new Error("Seat not found");
    let parsed;
    try {
      parsed = JSON.parse(raw);
    } catch {
      throw new Error("Invalid seat data");
    }
    if (parsed.status !== "held" || parsed.holderId !== holderId) {
      throw new Error("Seat not held by this holder");
    }
  }

  // All seats valid — mark them sold
  const multi = redis.multi();
  for (let i = 0; i < seatIds.length; i++) {
    const seatId = seatIds[i];
    const raw = current[i];
    const parsed = JSON.parse(raw);
    const newVal = {
      ...parsed,
      status: "sold",
      holderId: null,
      holdExpiresAt: null,
      bookingId: null, // set after booking saved
    };
    multi.hset(key, seatId, JSON.stringify(newVal));
  }

  await multi.exec();

  // Create booking record in DB
  const amount = await computeAmountForSeats(tripId, seatIds); // helper below
  const booking = await Booking.create({
    tripId,
    seats: seatIds,
    buyerEmail,
    amount,
    status: "confirmed",
  });

  // update each seat with bookingId in Redis
  const multi2 = redis.multi();
  for (let i = 0; i < seatIds.length; i++) {
    const seatId = seatIds[i];
    const raw = await redis.hget(key, seatId);
    const parsed = JSON.parse(raw);
    parsed.bookingId = booking.id;
    multi2.hset(key, seatId, JSON.stringify(parsed));
  }
  await multi2.exec();

  return booking;
}

async function computeAmountForSeats(tripId, seatIds) {
  // simple sum from Redis seat price field (price might be string)
  const key = seatsKey(tripId);
  const current = await redis.hmget(key, ...seatIds);
  let total = 0;
  for (const raw of current) {
    if (!raw) continue;
    const parsed = JSON.parse(raw);
    total += parsed.price ? parseFloat(parsed.price) : 0;
  }
  return total;
}

// Periodic cleanup: releases holds that expired (optional)
async function releaseExpiredHolds() {
  try {
    // scan all trips keys pattern (beware in prod - use better approach)
    const stream = redis.scanStream({ match: "trip:*:seats", count: 100 });
    stream.on("data", async (keys) => {
      for (const key of keys) {
        const data = await redis.hgetall(key);
        for (const [seatId, json] of Object.entries(data)) {
          let parsed;
          try { parsed = JSON.parse(json); } catch { continue; }
          if (parsed.status === "held" && parsed.holdExpiresAt) {
            if (Date.now() > parsed.holdExpiresAt) {
              // release
              parsed.status = "available";
              parsed.holderId = null;
              parsed.holdExpiresAt = null;
              await redis.hset(key, seatId, JSON.stringify(parsed));
              // notify sockets: key -> tripId extraction
              const m = key.match(/^trip:(.+):seats$/);
              if (m) {
                const tripId = m[1];
                io.to(`trip:${tripId}`).emit("seatUpdate", { seatId, status: "available", holderId: null });
              }
            }
          }
        }
      }
    });
    stream.on("end", () => {});
  } catch (err) {
    console.error("Release expired holds error:", err);
  }
}
// run cleanup every 15 seconds (tweak as needed)
setInterval(releaseExpiredHolds, 15000);

// -------------------- ROUTES --------------------

// Get all trips (with live seats from Redis)
app.get("/trips", async (req, res) => {
  try {
    const trips = await Trip.findAll({ order: [["departureTime", "ASC"]] });
    const result = [];
    for (const t of trips) {
      const seats = await getSeatsFromRedis(t.id);
      result.push({
        id: t.id,
        route: t.route,
        departureTime: t.departureTime,
        arrivalTime: t.arrivalTime,
        busType: t.busType,
        goLiveAt: t.goLiveAt,
        saleEndAt: t.saleEndAt,
        Seats: seats.length ? seats : undefined, // keep previous shape if seats exist
      });
    }
    res.json(result);
  } catch (err) {
    console.error("Trips fetch error:", err);
    res.status(500).json({ error: "Failed to fetch trips" });
  }
});

// Get seats for a trip (from Redis)
app.get("/seats", async (req, res) => {
  try {
    const { tripId } = req.query;
    if (!tripId) return res.status(400).json({ error: "tripId required" });

    const seats = await getSeatsFromRedis(tripId);
    // If Redis empty, fallback to DB Seats if present (seed scenario)
    if (!seats.length) {
      // attempt fallback to DB seats (so frontend isn't empty if not yet seeded into Redis)
      const dbSeats = await Seat.findAll({ where: { tripId } });
      if (dbSeats.length) {
        const mapped = dbSeats.map(s => ({
          id: s.id,
          row: s.row,
          number: s.number,
          price: s.price,
          status: s.status,
          holderId: s.holderId,
        }));
        return res.json(mapped);
      }
    }

    res.json(seats);
  } catch (err) {
    console.error("Seats fetch error:", err);
    res.status(500).json({ error: "Failed to fetch seats" });
  }
});
// -------------------- HEALTH CHECK --------------------
app.get("/health", async (req, res) => {
  try {
    // optional: check DB & Redis
    await sequelize.authenticate();
    await redis.ping();

    res.json({
      ok: true,
      status: "healthy",
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    console.error("Health check failed:", err);
    res.status(500).json({
      ok: false,
      status: "unhealthy",
      error: err.message,
    });
  }
});

// Hold seats
// Hold seats
app.post("/hold", async (req, res) => {
  const { tripId, seatIds, ttl } = req.body;

  // Debug log incoming body
  console.log("Incoming /hold request:", req.body);

  if (!tripId || !seatIds || !Array.isArray(seatIds) || seatIds.length === 0) {
    console.warn("❌ Invalid hold request:", req.body);
    return res.status(400).json({
      error: "tripId and seatIds required",
      received: req.body, // send back what was received for debugging
    });
  }

  // Generate holderId here
  const holderId = "HLD-" + Math.random().toString(36).substring(2, 8);

  try {
    const result = await holdSeatsAtomic(tripId, seatIds, holderId, ttl || 300);
    if (!result || result === 0) {
      console.warn("❌ Seats unavailable:", { tripId, seatIds });
      return res.status(400).json({ ok: false, error: "Seats unavailable" });
    }

    // Broadcast held seats
    for (const seatId of seatIds) {
      io.to(`trip:${tripId}`).emit("seatUpdate", { seatId, status: "held", holderId });
    }

    // Send back holderId so frontend can use it in purchase
    return res.json({ ok: true, holderId, seatIds });
  } catch (err) {
    console.error("Hold failed:", err);
    return res.status(500).json({ ok: false, error: "Hold failed", details: err.message });
  }
});



// Purchase seats
app.post("/purchase", async (req, res) => {
  const { tripId, seatIds, holderId, buyerEmail } = req.body;

  try {
    const key = `trip:${tripId}:seats`;
    const statuses = await redis.hmget(key, ...seatIds);

    const invalid = statuses.some((val) => {
      if (!val) return true;
      const parsed = JSON.parse(val);
      return parsed.holderId !== holderId || parsed.status !== "held";
    });

    if (invalid) {
      return res.status(400).json({ error: "Some seats not held or invalid holder" });
    }

    // Mark as sold
    const pipeline = redis.pipeline();
    seatIds.forEach((seatId) =>
      pipeline.hset(
        key,
        seatId,
        JSON.stringify({ status: "sold", holderId: null })
      )
    );
    await pipeline.exec();

    seatIds.forEach((seatId) =>
      io.to(`trip:${tripId}`).emit("seatUpdate", {
        seatId,
        status: "sold",
        holderId: null,
      })
    );

    const bookingId =
      "BKG-" + Math.random().toString(36).substring(2, 8).toUpperCase();

    // Save booking in DB for record
    await Booking.create({
      tripId,
      seats: seatIds,
      buyerEmail,
      amount: seatIds.length * 100, // adjust price calculation
      status: "confirmed",
    });

    res.json({ ok: true, bookingId, buyerEmail, seats: seatIds });
  } catch (err) {
    console.error("Purchase failed:", err);
    res.status(500).json({ error: "Purchase failed" });
  }
});

// -------------------- SOCKET.IO --------------------
io.on("connection", (socket) => {
  console.log("Client connected:", socket.id);

  socket.on("joinTrip", (tripId) => {
    socket.join(`trip:${tripId}`);
    console.log("Joined trip room:", tripId);
  });

  socket.on("leaveTrip", (tripId) => {
    socket.leave(`trip:${tripId}`);
    console.log("Left trip room:", tripId);
  });

  socket.on("disconnect", () => {
    console.log("Client disconnected:", socket.id);
  });
});

// -------------------- START SERVER --------------------
const PORT = process.env.PORT || 4000;
server.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
