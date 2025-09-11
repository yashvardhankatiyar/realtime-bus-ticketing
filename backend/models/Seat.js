import { DataTypes } from "sequelize";
import sequelize from "../db.js";

const Seat = sequelize.define("Seat", {
  id: { type: DataTypes.UUID, primaryKey: true, defaultValue: DataTypes.UUIDV4 },
  tripId: { type: DataTypes.UUID, allowNull: false },
  row: { type: DataTypes.STRING },
  number: { type: DataTypes.INTEGER },
  price: { type: DataTypes.DECIMAL },
  status: { type: DataTypes.ENUM("available","held","sold"), defaultValue: "available" },
  holderId: { type: DataTypes.STRING },
  holdExpiresAt: { type: DataTypes.DATE },
  bookingId: { type: DataTypes.UUID },
}, {
  tableName: "seats",
  freezeTableName: true,
});

export default Seat;
