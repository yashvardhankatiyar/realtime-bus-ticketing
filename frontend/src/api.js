import axios from "axios";

//const API_BASE_URL = import.meta.env.VITE_API_BASE_URL;
const API_BASE_URL = "http://localhost:4000";


const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 10000,
  headers: { "Content-Type": "application/json" },
});

// ------------------- Trips -------------------

// Get all trips
export const getTrips = async () => {
  const response = await api.get("/trips");
  return response.data;
};

// Get seats for a trip
export const getSeats = async (tripId) => {
  const response = await api.get("/seats", { params: { tripId } });
  return response.data;
};

// ------------------- Booking Flow -------------------

// Hold seats (no holderId sent, backend generates one)
export const holdSeats = async (tripId, seatIds, ttl) => {
  const response = await api.post("/hold", { tripId, seatIds, ttl });
  // Response includes: { ok: true, holderId, seatIds }
  return response.data;
};

// Purchase seats (requires holderId from /hold response)
export const purchaseSeats = async (tripId, seatIds, holderId, buyerEmail) => {
  const response = await api.post("/purchase", {
    tripId,
    seatIds,
    holderId,
    buyerEmail,
  });
  return response.data;
};

export default api;
