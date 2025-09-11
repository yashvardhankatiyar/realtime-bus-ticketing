import { useState, useEffect, useRef } from 'react';
import { getSeats, holdSeats, purchaseSeats } from './api';
import { initSocket, joinTrip, leaveTrip, onSeatUpdate, offSeatUpdate } from './socket';

// MUI imports
import Box from '@mui/material/Box';
import Grid from '@mui/material/Grid';
import Typography from '@mui/material/Typography';
import Button from '@mui/material/Button';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Chip from '@mui/material/Chip';
import Snackbar from '@mui/material/Snackbar';
import Alert from '@mui/material/Alert';
import Divider from '@mui/material/Divider';
import IconButton from '@mui/material/IconButton';
import CloseIcon from '@mui/icons-material/Close';
import CircularProgress from '@mui/material/CircularProgress';
import Tooltip from '@mui/material/Tooltip';

const SeatMap = ({ tripId }) => {
  const [seats, setSeats] = useState([]);
  const [selectedSeats, setSelectedSeats] = useState([]);
  const [heldSeatIds, setHeldSeatIds] = useState([]);
  const [timeLeft, setTimeLeft] = useState(0);
  const [buyerEmail, setBuyerEmail] = useState('');
  const [step, setStep] = useState('select'); // select → payment → success
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);
  const [holderId, setHolderId] = useState(null);
  const [loadingSeats, setLoadingSeats] = useState(false);
  const [loadingAction, setLoadingAction] = useState(false);

  useEffect(() => {
    const socket = initSocket();

    const loadSeats = async () => {
      setLoadingSeats(true);
      try {
        const data = await getSeats(tripId);
        setSeats(data);
      } catch {
        setError('Failed to load seats');
      } finally {
        setLoadingSeats(false);
      }
    };

    loadSeats();
    joinTrip(tripId);
    onSeatUpdate((data) => {
      setSeats((prev) =>
        prev.map((s) =>
          s.id === data.seatId ? { ...s, status: data.status, holderId: data.holderId } : s
        )
      );
    });

    return () => {
      leaveTrip(tripId);
      offSeatUpdate();
    };
  }, [tripId]);

  useEffect(() => {
    if (step !== 'payment' || timeLeft <= 0) return;

    const timer = setInterval(() => {
      setTimeLeft((t) => {
        if (t <= 1) {
          setStep('select');
          setHeldSeatIds([]);
          setSelectedSeats([]);
          setHolderId(null);
          setBuyerEmail('');
          return 0;
        }
        return t - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [step, timeLeft]);

  const toggleSeat = (seat) => {
    if (seat.status === 'sold' || (seat.status === 'held' && seat.holderId !== holderId)) return;
    setSelectedSeats((prev) =>
      prev.includes(seat.id) ? prev.filter((id) => id !== seat.id) : [...prev, seat.id]
    );
  };

  const handleHold = async () => {
    if (!selectedSeats.length || loadingAction) return;
    setLoadingAction(true);
    try {
      const res = await holdSeats(tripId, selectedSeats, 300);
      if (res.ok) {
        setHeldSeatIds(selectedSeats);
        setHolderId(res.holderId);
        setStep('payment');
        setTimeLeft(300);
      }
    } catch {
      setError('Failed to hold seats');
    } finally {
      setLoadingAction(false);
    }
  };

  const handlePurchase = async () => {
    if (!buyerEmail.trim() || loadingAction) {
      if (!buyerEmail.trim()) setError('Enter a valid email first');
      return;
    }
    setLoadingAction(true);
    try {
      const res = await purchaseSeats(tripId, heldSeatIds, holderId, buyerEmail);
      if (res.ok) {
        setResult(res);
        setStep('success');
        setSelectedSeats([]);
        setHeldSeatIds([]);
        setHolderId(null);
        setTimeLeft(0);
      } else {
        setError(res?.message || 'Purchase failed');
      }
    } catch {
      setError('Purchase failed');
    } finally {
      setLoadingAction(false);
    }
  };

  const formatTime = (s) => `${Math.floor(s / 60)}:${(s % 60).toString().padStart(2, '0')}`;

  const grouped = seats.reduce((acc, seat) => {
    acc[seat.row] = acc[seat.row] || [];
    acc[seat.row].push(seat);
    return acc;
  }, {});
  Object.values(grouped).forEach((row) => row.sort((a, b) => a.number - b.number));
  const rows = Object.keys(grouped).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));

  return (
    <Box sx={{ width: '100%' }}>
      {/* Error snackbar */}
      <Snackbar
        open={Boolean(error)}
        autoHideDuration={6000}
        onClose={() => setError(null)}
        anchorOrigin={{ vertical: 'top', horizontal: 'center' }}
      >
        <Alert onClose={() => setError(null)} severity="error" sx={{ width: '100%' }}>
          {error}
        </Alert>
      </Snackbar>

      {/* Loading seats */}
      {loadingSeats && (
        <Box sx={{ display: 'flex', justifyContent: 'center', p: 4 }}>
          <CircularProgress />
        </Box>
      )}

      {!loadingSeats && step === 'select' && (
        <Grid container spacing={2}>
          <Grid item xs={12} md={9}>
            <Paper variant="outlined" sx={{ p: 2 }}>
              <Stack spacing={1}>
                <Typography variant="subtitle2" color="text.secondary">Bus Layout</Typography>

                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  {rows.map((row) => (
                    <Box key={row} sx={{ display: 'flex', alignItems: 'center' }}>
                      <Typography sx={{ width: 28, mr: 1, textAlign: 'center' }}>{row}</Typography>

                      <Box sx={{ display: 'flex', gap: 1 }}>
                        {grouped[row].map((seat, i) => (
                          <Tooltip key={seat.id} title={`Seat ${seat.number} (${seat.status})`}>
                            <Box sx={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                              <Button
                                size="small"
                                variant={
                                  selectedSeats.includes(seat.id)
                                    ? 'contained'
                                    : seat.status === 'sold'
                                    ? 'outlined'
                                    : seat.status === 'held'
                                    ? 'outlined'
                                    : 'outlined'
                                }
                                onClick={() => toggleSeat(seat)}
                                disabled={seat.status === 'sold' || (seat.status === 'held' && seat.holderId !== holderId) || loadingAction}
                                sx={{
                                  minWidth: 36,
                                  minHeight: 36,
                                  px: 1,
                                  bgcolor: selectedSeats.includes(seat.id) ? 'primary.main' : undefined,
                                  color: selectedSeats.includes(seat.id) ? 'primary.contrastText' : undefined,
                                  borderColor:
                                    seat.status === 'sold' ? 'error.main' : seat.status === 'held' ? 'warning.main' : undefined,
                                }}
                              >
                                <Typography variant="button" sx={{ fontSize: 12 }}>{seat.number}</Typography>
                              </Button>

                              {/* Insert aisle after second seat */}
                              {i === 1 && <Box sx={{ width: 18, mx: 1 }} />}
                            </Box>
                          </Tooltip>
                        ))}
                      </Box>
                    </Box>
                  ))}
                </Box>
              </Stack>
            </Paper>
          </Grid>

          <Grid item xs={12} md={3}>
            <Paper sx={{ p: 2 }}>
              <Typography variant="subtitle1">Selection</Typography>
              <Divider sx={{ my: 1 }} />
              <Stack spacing={1}>
                <Typography variant="body2" color="text.secondary">
                  Selected: {selectedSeats.length}
                </Typography>

                <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
                  {selectedSeats.map((id) => {
                    const s = seats.find((x) => x.id === id);
                    return <Chip key={id} label={s ? s.number : id} size="small" />;
                  })}
                </Box>

                <Box sx={{ display: 'flex', gap: 1, mt: 1 }}>
                  <Button
                    variant="contained"
                    onClick={handleHold}
                    disabled={selectedSeats.length === 0 || loadingAction}
                    fullWidth
                  >
                    {loadingAction ? <CircularProgress size={20} color="inherit" /> : 'Hold Seats & Continue'}
                  </Button>
                </Box>

                <Divider />

                <Typography variant="caption" color="text.secondary">
                  Legend
                </Typography>
                <Stack direction="row" spacing={1} sx={{ mt: 1, flexWrap: 'wrap' }}>
                  <Chip label="Available" size="small" variant="outlined" />
                  <Chip label="Selected" size="small" color="primary" />
                  <Chip label="Held" size="small" color="warning" variant="outlined" />
                  <Chip label="Sold" size="small" color="error" variant="outlined" />
                </Stack>
              </Stack>
            </Paper>
          </Grid>
        </Grid>
      )}

      {step === 'payment' && (
        <Paper sx={{ p: 2 }}>
          <Stack spacing={2}>
            <Typography variant="h6">Complete Purchase</Typography>
            <Typography variant="body2" color="text.secondary">
              Time remaining: <strong>{formatTime(timeLeft)}</strong>
            </Typography>

            <TextField
              label="Email"
              variant="outlined"
              type="email"
              value={buyerEmail}
              onChange={(e) => setBuyerEmail(e.target.value)}
              fullWidth
              error={Boolean(error && !buyerEmail.trim())}
              helperText={error && !buyerEmail.trim() ? 'Email is required' : ''}
            />

            <Box sx={{ display: 'flex', gap: 1 }}>
              <Button variant="contained" onClick={handlePurchase} disabled={loadingAction}>
                {loadingAction ? <CircularProgress size={20} color="inherit" /> : 'Confirm Purchase'}
              </Button>
              <Button
                variant="outlined"
                onClick={() => {
                  setStep('select');
                  setHeldSeatIds([]);
                  setSelectedSeats([]);
                  setHolderId(null);
                  setTimeLeft(0);
                }}
                disabled={loadingAction}
              >
                Cancel
              </Button>
            </Box>

            <Divider />

            <Typography variant="body2">Held Seats:</Typography>
            <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
              {heldSeatIds.map((id) => {
                const s = seats.find((x) => x.id === id);
                return <Chip key={id} label={s ? s.number : id} />;
              })}
            </Box>
          </Stack>
        </Paper>
      )}

      {step === 'success' && result && (
        <Paper sx={{ p: 2 }}>
          <Stack spacing={1}>
            <Stack direction="row" justifyContent="space-between" alignItems="center">
              <Typography variant="h6">Booking Confirmed ✅</Typography>
              <IconButton onClick={() => {
                setStep('select');
                setResult(null);
              }}>
                <CloseIcon />
              </IconButton>
            </Stack>

            <Typography variant="body2">Booking ID: <strong>{result.bookingId}</strong></Typography>
            <Typography variant="body2">Email: <strong>{result.buyerEmail}</strong></Typography>
            <Typography variant="body2">Seats: <strong>{result.seats.join(', ')}</strong></Typography>

            <Box sx={{ display: 'flex', gap: 1 }}>
              <Button variant="contained" onClick={() => {
                setStep('select');
                setResult(null);
              }}>Book Again</Button>
            </Box>
          </Stack>
        </Paper>
      )}
    </Box>
  );
};

export default SeatMap;