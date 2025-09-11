// backend/seed.js
import dotenv from "dotenv";
dotenv.config();

import { v4 as uuidv4 } from "uuid";
import sequelize from "./db.js";
import { Trip, Seat } from "./models/index.js";

async function seed() {
  try {
    console.log("🔹 Seeding database...");

    // Reset database
    await sequelize.sync({ force: true });

    // Define multiple trips
    const tripsData = [
      {
        route: "Kanpur → Patna",
        departureTime: new Date(Date.now() + 1 * 60 * 60 * 1000),
        arrivalTime: new Date(Date.now() + 8 * 60 * 60 * 1000),
        busType: "Sleeper",
        goLiveAt: new Date(),
        saleEndAt: new Date(Date.now() + 4 * 60 * 60 * 1000),
      },
      {
        route: "Delhi → Lucknow",
        departureTime: new Date(Date.now() + 2 * 60 * 60 * 1000),
        arrivalTime: new Date(Date.now() + 10 * 60 * 60 * 1000),
        busType: "AC Seater",
        goLiveAt: new Date(),
        saleEndAt: new Date(Date.now() + 6 * 60 * 60 * 1000),
      },
      {
        route: "Mumbai → Pune",
        departureTime: new Date(Date.now() + 30 * 60 * 1000),
        arrivalTime: new Date(Date.now() + 3 * 60 * 60 * 1000),
        busType: "Express",
        goLiveAt: new Date(),
        saleEndAt: new Date(Date.now() + 2 * 60 * 60 * 1000),
      },
    ];

    const seatRows = [
      { row: "A", numbers: [1, 2, 3, 4, 5, 6] },
      { row: "B", numbers: [1, 2, 3, 4, 5, 6] },
      { row: "C", numbers: [1, 2, 3, 4, 5, 6] },
      { row: "D", numbers: [1, 2, 3, 4, 5, 6] },
    ];

    for (const tripData of tripsData) {
      const trip = await Trip.create(tripData);

      const seats = [];
      for (const r of seatRows) {
        for (const n of r.numbers) {
          seats.push({
            id: uuidv4(),
            tripId: trip.id,
            row: r.row,
            number: n,
            price: r.row === "A" ? 150 : 100,
            status: "available",
          });
        }
      }

      await Seat.bulkCreate(seats);
      console.log(`✅ Seeded trip ${trip.route} with ${seats.length} seats`);
    }

    console.log("🎉 All trips seeded successfully!");
    process.exit(0);

  } catch (err) {
    console.error("❌ Seed error:", err);
    process.exit(1);
  }
}

seed();
