import { Server as SocketIOServer } from 'socket.io';
import { Server as HttpServer } from 'http';

let io: SocketIOServer;

export const initSocket = (server: HttpServer) => {
  io = new SocketIOServer(server, {
    cors: {
      origin: '*',
      methods: ['GET', 'POST']
    }
  });

  io.on('connection', (socket) => {
    console.log(`Socket connected: ${socket.id}`);

    socket.on('join_room', (room: string) => {
      if (room) {
        socket.join(room);
      }
    });

    socket.on('join_nurse_room', () => {
      socket.join('nurses');
      console.log(`Socket ${socket.id} joined nurses room`);
    });

    socket.on('join_patient_room', (patientId: string) => {
      socket.join(`patient_${patientId}`);
      console.log(`Socket ${socket.id} joined patient room: ${patientId}`);
    });

    socket.on('join_booking_room', (bookingId: string) => {
      socket.join(`booking_${bookingId}`);
      console.log(`Socket ${socket.id} joined booking room: ${bookingId}`);
    });

    // Patient joins a global room to see all nearby nurses
    socket.on('join_global_patients', () => {
      socket.join('global_patients');
    });

    // Nurse broadcasts their location before being booked
    socket.on('idle_nurse_location', (data: { nurseId: string; name?: string; skills?: string; rating?: number; experience?: number; latitude: number; longitude: number }) => {
      io.to('global_patients').emit('nearby_nurse_update', data);
    });

    socket.on('update_nurse_location', (data: { bookingId: string; latitude: number; longitude: number }) => {
      // Broadcast the location to the patient in the booking room
      io.to(`booking_${data.bookingId}`).emit('nurse_location', {
        latitude: data.latitude,
        longitude: data.longitude
      });
    });

    socket.on('booking_chat_message', (data: { bookingId: string; text: string; sender: string; time: string; id: string }) => {
      if (data?.bookingId && data?.text) {
        socket.to(`booking_${data.bookingId}`).emit('booking_chat_message', data);
      }
    });

    socket.on('vitals_update', (data: { userId: string; deviceName?: string; hr?: number | null; bp?: string | null; spo2?: number | null; temp?: string | null; glucose?: number | null; recordedAt?: string }) => {
      if (data?.userId) {
        io.to(`patient_${data.userId}`).emit('vitals_update', data);
      }
    });

    socket.on('disconnect', () => {
      console.log(`Socket disconnected: ${socket.id}`);
    });
  });

  return io;
};

export const getIO = () => {
  if (!io) {
    throw new Error('Socket.io is not initialized!');
  }
  return io;
};
