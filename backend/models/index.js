import Trip from "./Trip.js";
import Seat from "./Seat.js";
import Booking from "./Booking.js";

// Associations
Trip.hasMany(Seat, { foreignKey: "tripId", as: "Seats" });
Seat.belongsTo(Trip, { foreignKey: "tripId", as: "Trip" });

Trip.hasMany(Booking, { foreignKey: "tripId", as: "Bookings" });
Booking.belongsTo(Trip, { foreignKey: "tripId", as: "Trip" });

export { Trip, Seat, Booking };
