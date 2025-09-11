import { useState, useEffect } from "react";
import { getTrips, getSeats, holdSeats, purchaseSeats } from "./api";
import './app.css';

function App() {
  const [trips, setTrips] = useState([]);
  const [tripId, setTripId] = useState(null);
  const [seats, setSeats] = useState([]);
  const [selected, setSelected] = useState([]);
  const [holderId, setHolderId] = useState(null);
  const [buyerEmail, setBuyerEmail] = useState("");
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [timeLeft, setTimeLeft] = useState(0);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    (async () => {
      setLoading(true);
      try {
        const t = await getTrips();
        setTrips(t);
        if (t.length > 0) setTripId(t[0].id);
      } catch {
        setError("Failed to load trips");
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  useEffect(() => {
    if (!tripId) return;
    (async () => {
      setLoading(true);
      try {
        const s = await getSeats(tripId);
        setSeats(s.sort((a, b) => a.number - b.number));
      } catch {
        setError("Failed to load seats");
      } finally {
        setLoading(false);
      }
    })();
  }, [tripId]);

  useEffect(() => {
    if (timeLeft <= 0 || !holderId) return;

    const timer = setInterval(() => {
      setTimeLeft((t) => {
        if (t <= 1) {
          setHolderId(null);
          setSelected([]);
          setBuyerEmail("");
          return 0;
        }
        return t - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [timeLeft, holderId]);

  useEffect(() => {
    if (error) {
      const timeout = setTimeout(() => setError(""), 5000);
      return () => clearTimeout(timeout);
    }
  }, [error]);

  const toggleSeat = (id, status) => {
    if (status === "sold" || loading) return;
    setSelected((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const hold = async () => {
    if (!selected.length || loading) return;
    setLoading(true);
    try {
      const res = await holdSeats(tripId, selected, 300);
      setHolderId(res.holderId);
      setSelected(res.seatIds);
      setTimeLeft(300);
    } catch {
      setError("Hold failed");
    } finally {
      setLoading(false);
    }
  };

  const purchase = async () => {
    if (!buyerEmail.trim() || loading) {
      if (!buyerEmail.trim()) setError("Enter a valid email first");
      return;
    }
    setLoading(true);
    try {
      const res = await purchaseSeats(tripId, selected, holderId, buyerEmail);
      setResult(res);
      setTimeLeft(0);
      setHolderId(null);
    } catch {
      setError("Purchase failed");
    } finally {
      setLoading(false);
    }
  };

  const formatTime = (s) => `${Math.floor(s / 60)}:${(s % 60).toString().padStart(2, '0')}`;

  // Chunk seats into rows of 4 for bus layout
  const rows = [];
  for (let i = 0; i < seats.length; i += 4) {
    rows.push(seats.slice(i, i + 4));
  }

  return (
    <div className="app">
      <h1>🚌 Bus Booking</h1>

      {error && <p className="error">{error}</p>}

      {loading && <div className="loading">Loading...</div>}

      <section className="trips-section">
        <h2>Trips</h2>
        <ul className="trips-list">
          {trips.map((t) => (
            <li key={t.id}>
              <button
                onClick={() => setTripId(t.id)}
                className={`trip-button ${tripId === t.id ? 'active' : ''}`}
                disabled={loading}
              >
                {t.route}
              </button>
            </li>
          ))}
        </ul>
      </section>

      {tripId && (
        <section className="seats-section">
          <h2>Seats for Trip </h2>
          <div className="seat-map">
            {rows.map((row, rowIndex) => (
              <div key={rowIndex} className="seat-row">
                {row.map((s, i) => (
                  <>
                    <button
                      key={s.id}
                      disabled={s.status === "sold" || loading}
                      onClick={() => toggleSeat(s.id, s.status)}
                      className={`seat-button ${
                        selected.includes(s.id)
                          ? 'selected'
                          : s.status === "sold"
                          ? 'sold'
                          : s.status === "held"
                          ? 'held'
                          : 'available'
                      }`}
                    >
                      {s.number}
                    </button>
                    {i === 1 && <div className="aisle" />}
                  </>
                ))}
              </div>
            ))}
          </div>

          <div className="legend">
            <span className="legend-item available">Available</span>
            <span className="legend-item selected">Selected</span>
            <span className="legend-item held">Held</span>
            <span className="legend-item sold">Sold</span>
          </div>

          <h3>Selected: {selected.map(id => seats.find(s => s.id === id)?.number || id).join(", ")}</h3>

          {!holderId && !result && (
            <button
              onClick={hold}
              disabled={!selected.length || loading}
              className="action-button hold"
            >
              {loading ? 'Holding...' : 'Hold Seats'}
            </button>
          )}

          {holderId && !result && (
            <div className="payment-section">
              <p>Time remaining: <strong>{formatTime(timeLeft)}</strong></p>
              <input
                value={buyerEmail}
                onChange={(e) => setBuyerEmail(e.target.value)}
                placeholder="Your email"
                type="email"
                className="email-input"
              />
              <button
                onClick={purchase}
                disabled={loading}
                className="action-button purchase"
              >
                {loading ? 'Purchasing...' : 'Purchase'}
              </button>
              <button
                onClick={() => {
                  setHolderId(null);
                  setSelected([]);
                  setBuyerEmail("");
                  setTimeLeft(0);
                }}
                disabled={loading}
                className="action-button cancel"
              >
                Cancel
              </button>
            </div>
          )}

          {result && (
            <div className="success-section">
              <h3>✅ Booking Confirmed</h3>
              <p>ID: {result.bookingId}</p>
              <p>Email: {result.buyerEmail}</p>
              <p>Seats: {result.seats.join(", ")}</p>
              <button
                onClick={() => {
                  setResult(null);
                  setSelected([]);
                }}
                className="action-button book-again"
              >
                Book Again
              </button>
            </div>
          )}
        </section>
      )}
    </div>
  );
}

export default App;