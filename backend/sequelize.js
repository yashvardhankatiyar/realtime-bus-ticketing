// backend/sequelize.js
const { Sequelize } = require("sequelize");
require("dotenv").config();

if (process.env.DATABASE_URL) {
  // Supabase / Production (Postgres)
  module.exports = new Sequelize(process.env.DATABASE_URL, {
    dialect: "postgres",
    protocol: "postgres",
    dialectOptions: {
      ssl: {
        require: true,
        rejectUnauthorized: false, // allow self-signed certs
      },
    },
    logging: false,
  });
} else {
  // Local SQLite fallback (dev mode)
  module.exports = new Sequelize({
    dialect: "sqlite",
    storage: "database.sqlite",
    logging: false,
  });
}
