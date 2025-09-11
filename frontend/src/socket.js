import { io } from 'socket.io-client'

let socket = null

export const initSocket = () => {
  if (!socket) {
    socket = io('http://localhost:4000', {
      transports: ['websocket', 'polling'],
      reconnection: true
    })

    socket.on('connect', () => console.log('✅ Socket connected:', socket.id))
    socket.on('disconnect', (reason) => console.log('❌ Socket disconnected:', reason))
    socket.on('connect_error', (err) => console.error('⚠️ Socket error:', err))
  }
  return socket
}

export const joinTrip = (tripId) => {
  socket?.emit('joinTrip', tripId)
}
export const leaveTrip = (tripId) => {
  socket?.emit('leaveTrip', tripId)
}
export const onSeatUpdate = (cb) => {
  socket?.on('seatUpdate', cb)
}
export const offSeatUpdate = (cb) => {
  socket?.off('seatUpdate', cb)
}
