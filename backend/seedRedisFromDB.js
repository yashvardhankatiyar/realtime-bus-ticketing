// backend/seedRedisFromDB.js
import dotenv from "dotenv";
dotenv.config();

import redis from "./redisClient.js";
import sequelize from "./db.js";
import { Trip, Seat } from "./models/index.js";

async function seedAllTrips() {
  try {
    await sequelize.authenticate();
    console.log("✅ DB connected");

    // Fetch all trips
    const trips = await Trip.findAll();
    if (!trips.length) {
      console.warn("⚠️ No trips found in DB. Run seed.js first.");
      process.exit(0);
    }

    console.log(`🔹 Found ${trips.length} trips in DB`);

    for (const trip of trips) {
      const seats = await Seat.findAll({ where: { tripId: trip.id } });
      console.log(`   Trip ${trip.route} → ${seats.length} seats`);

      const key = `trip:${trip.id}:seats`;
      const mapping = {};

      for (const s of seats) {
        mapping[s.id] = JSON.stringify({
          row: s.row,
          number: s.number,
          price: s.price,
          status: s.status || "available",
          holderId: s.holderId || null,
          holdExpiresAt: s.holdExpiresAt || null,
          bookingId: s.bookingId || null,
        });
      }

      if (Object.keys(mapping).length) {
        await redis.del(key); // clear old data
        await redis.hset(key, mapping);
        console.log(`   ✅ Seeded ${Object.keys(mapping).length} seats into Redis (${key})`);
      }
    }

    console.log("🎉 All trips seeded into Redis!");
    process.exit(0);
  } catch (err) {
    console.error("❌ Seeding error:", err);
    process.exit(1);
  }
}

seedAllTrips();
