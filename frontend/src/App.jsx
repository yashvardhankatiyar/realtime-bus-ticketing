// App.jsx
import { useState, useEffect } from "react";
import { getTrips, getSeats, holdSeats, purchaseSeats } from "./api";

function App() {
  const [trips, setTrips] = useState([]);
  const [tripId, setTripId] = useState(null);
  const [seats, setSeats] = useState([]);
  const [selected, setSelected] = useState([]);
  const [holderId, setHolderId] = useState(null);
  const [buyerEmail, setBuyerEmail] = useState("");
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    (async () => {
      try {
        const t = await getTrips();
        setTrips(t);
        if (t.length > 0) setTripId(t[0].id);
      } catch {
        setError("Failed to load trips");
      }
    })();
  }, []);

  useEffect(() => {
    if (!tripId) return;
    (async () => {
      try {
        const s = await getSeats(tripId);
        setSeats(s);
      } catch {
        setError("Failed to load seats");
      }
    })();
  }, [tripId]);

  const toggleSeat = (id, status) => {
    if (status === "sold") return;
    setSelected((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const hold = async () => {
    try {
      const res = await holdSeats(tripId, selected, 300);
      setHolderId(res.holderId);
      setSelected(res.seatIds);
    } catch {
      setError("Hold failed");
    }
  };

  const purchase = async () => {
    try {
      const res = await purchaseSeats(tripId, selected, holderId, buyerEmail);
      setResult(res);
    } catch {
      setError("Purchase failed");
    }
  };

  return (
    <div style={{ fontFamily: "Arial, sans-serif", padding: "20px" }}>
      <h1 style={{ textAlign: "center" }}>🚌 Bus Booking</h1>

      {error && <p style={{ color: "red" }}>{error}</p>}

      <h2>Trips</h2>
      <ul style={{ listStyle: "none", padding: 0 }}>
        {trips.map((t) => (
          <li key={t.id} style={{ marginBottom: "5px" }}>
            <button
              onClick={() => setTripId(t.id)}
              style={{
                padding: "6px 12px",
                border: "1px solid #ccc",
                cursor: "pointer",
                background: tripId === t.id ? "#007bff" : "#f9f9f9",
                color: tripId === t.id ? "#fff" : "#000",
              }}
            >
              {t.route} ({t.id})
            </button>
          </li>
        ))}
      </ul>

      <h2>Seats for Trip {tripId}</h2>
      <div style={{ display: "flex", flexWrap: "wrap", gap: "6px" }}>
        {seats.map((s) => (
          <button
            key={s.id}
            disabled={s.status === "sold"}
            onClick={() => toggleSeat(s.id, s.status)}
            style={{
              padding: "8px 10px",
              border: "1px solid #ccc",
              cursor: s.status === "sold" ? "not-allowed" : "pointer",
              background: selected.includes(s.id)
                ? "#28a745"
                : s.status === "sold"
                ? "#ccc"
                : "#f9f9f9",
              color: selected.includes(s.id) ? "#fff" : "#000",
              borderRadius: "4px",
              minWidth: "50px",
              textAlign: "center",
            }}
          >
            {s.number} <br />[{s.status}]
          </button>
        ))}
      </div>

      <h3>Selected: {selected.join(", ")}</h3>

      {!holderId && (
        <button
          onClick={hold}
          disabled={!selected.length}
          style={{
            marginTop: "10px",
            padding: "8px 16px",
            background: "#007bff",
            color: "#fff",
            border: "none",
            cursor: "pointer",
          }}
        >
          Hold Seats
        </button>
      )}

      {holderId && !result && (
        <div style={{ marginTop: "20px" }}>
          <input
            value={buyerEmail}
            onChange={(e) => setBuyerEmail(e.target.value)}
            placeholder="Your email"
            style={{ padding: "6px", marginRight: "10px" }}
          />
          <button
            onClick={purchase}
            style={{
              padding: "8px 16px",
              background: "#28a745",
              color: "#fff",
              border: "none",
              cursor: "pointer",
            }}
          >
            Purchase
          </button>
        </div>
      )}

      {result && (
        <div style={{ marginTop: "20px", border: "1px solid #ccc", padding: "10px" }}>
          <h3>✅ Booking Confirmed</h3>
          <p>ID: {result.bookingId}</p>
          <p>Email: {result.buyerEmail}</p>
          <p>Seats: {result.seats.join(", ")}</p>
        </div>
      )}
    </div>
  );
}

export default App;
