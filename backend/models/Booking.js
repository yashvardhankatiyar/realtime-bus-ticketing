import { DataTypes } from "sequelize";
import sequelize from "../db.js";

const Booking = sequelize.define("Booking", {
  id: { type: DataTypes.UUID, primaryKey: true, defaultValue: DataTypes.UUIDV4 },
  tripId: { type: DataTypes.UUID, allowNull: false },
  seats: { type: DataTypes.JSONB },
  buyerEmail: { type: DataTypes.STRING },
  amount: { type: DataTypes.DECIMAL },
  status: { type: DataTypes.ENUM("pending","confirmed","cancelled"), defaultValue: "confirmed" },
}, {
  tableName: "bookings",
  freezeTableName: true,
});

export default Booking;
