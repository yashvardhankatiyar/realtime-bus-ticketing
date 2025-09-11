import { DataTypes } from "sequelize";
import sequelize from "../db.js";

const Trip = sequelize.define("Trip", {
  id: { type: DataTypes.UUID, primaryKey: true, defaultValue: DataTypes.UUIDV4 },
  route: { type: DataTypes.STRING, allowNull: false },
  departureTime: { type: DataTypes.DATE, allowNull: false },
  arrivalTime: { type: DataTypes.DATE, allowNull: false },
  busType: { type: DataTypes.STRING },
  goLiveAt: { type: DataTypes.DATE },
  saleEndAt: { type: DataTypes.DATE },
}, {
  tableName: "trips",
  freezeTableName: true,
});

export default Trip;
