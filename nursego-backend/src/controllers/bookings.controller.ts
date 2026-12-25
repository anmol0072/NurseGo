import { Request, Response } from 'express';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export const createBooking = async (req: Request, res: Response): Promise<void> => {
  try {
    const { patientId, serviceName, totalAmount, distance, paymentMethod, prescriptionUrl, isEmergency, patientLat, patientLng, address, scheduledDate, scheduledTime } = req.body;

    if (!patientId || !serviceName || !totalAmount) {
      res.status(400).json({ success: false, message: 'Missing required fields' });
      return;
    }

    // Find service by name to link it (case-insensitive fallback)
    let service = await prisma.service.findFirst({
      where: { name: serviceName }
    });
    if (!service) {
      service = await prisma.service.findFirst({
        where: { name: { contains: serviceName.split(' ')[0], mode: 'insensitive' } }
      });
    }

    if (!service) {
      res.status(404).json({ success: false, message: 'Service not found in DB' });
      return;
    }

    const numericTotal = Number(totalAmount);
    const methodUpper = String(paymentMethod || 'UPI').toUpperCase();

    const newBooking = await prisma.$transaction(async (tx) => {
      if (methodUpper === 'WALLET') {
        const patient = await tx.user.findUnique({ where: { id: patientId } });
        if (!patient || (patient.walletBalance || 0) < numericTotal) {
          throw new Error('Insufficient NurseGo Wallet balance');
        }
        await tx.user.update({
          where: { id: patientId },
          data: { walletBalance: { decrement: numericTotal } },
        });
      }

      return tx.booking.create({
        data: {
          patientId,
          serviceId: service!.id,
          totalAmount: numericTotal,
          distance: distance || 4,
          paymentMethod: methodUpper,
          prescriptionUrl: prescriptionUrl || null,
          isEmergency: Boolean(isEmergency),
          patientLat: typeof patientLat === 'number' ? patientLat : null,
          patientLng: typeof patientLng === 'number' ? patientLng : null,
          address: address || null,
          scheduledDate: scheduledDate || null,
          scheduledTime: scheduledTime || null,
          status: 'PENDING',
          paymentStatus: methodUpper === 'CASH' ? 'PENDING' : 'SUCCESS',
        },
        include: {
          service: true,
          patient: { select: { id: true, name: true, phone: true } },
        },
      });
    });

    // Notify all nurses in the "nurses" room about the new booking
    try {
      const io = require('../socket').getIO();
      io.to('nurses').emit('new_booking', newBooking);
    } catch (socketError) {
      console.error('Socket error on create booking:', socketError);
    }

    res.json({ success: true, booking: newBooking });
  } catch (error: any) {
    console.error('Create Booking Error:', error);
    const status = error?.message?.includes('Insufficient') ? 400 : 500;
    res.status(status).json({ success: false, message: error?.message || 'Internal server error' });
  }
};

export const getPatientBookings = async (req: Request, res: Response): Promise<void> => {
  try {
    // @ts-ignore
    const userId = req.user?.userId;
    
    if (!userId) {
      res.status(401).json({ success: false, message: 'Unauthorized' });
      return;
    }

    const bookings = await prisma.booking.findMany({
      where: { patientId: userId },
      include: {
        service: true,
        nurse: true,
        treatmentReport: true,
      },
      orderBy: { createdAt: 'desc' }
    });

    res.json({ success: true, bookings });
  } catch (error) {
    console.error('Fetch Bookings Error:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
};

export const getNurseBookings = async (req: Request, res: Response): Promise<void> => {
  try {
    // @ts-ignore
    const nurseId = req.user?.userId;
    if (!nurseId) {
      res.status(401).json({ success: false, message: 'Unauthorized' });
      return;
    }

    const bookings = await prisma.booking.findMany({
      where: { nurseId },
      include: {
        service: true,
        patient: { select: { id: true, name: true, phone: true, address: true } },
        treatmentReport: true,
      },
      orderBy: { createdAt: 'desc' },
    });

    res.json({ success: true, bookings });
  } catch (error) {
    console.error('Fetch Nurse Bookings Error:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
};

export const getRecordsCount = async (req: Request, res: Response): Promise<void> => {
  try {
    // @ts-ignore
    const userId = req.user?.userId;
    if (!userId) {
      res.status(401).json({ success: false, message: 'Unauthorized' });
      return;
    }

    const [bookingRecords, manualDocs] = await Promise.all([
      prisma.booking.count({
        where: {
          patientId: userId,
          OR: [
            { treatmentReport: { isNot: null } },
            { prescriptionUrl: { not: null } },
          ],
        },
      }),
      prisma.document.count({ where: { userId } }),
    ]);

    res.json({ success: true, count: bookingRecords + manualDocs });
  } catch (error) {
    console.error('Get Records Count Error:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
};

export const getAvailableBookings = async (req: Request, res: Response): Promise<void> => {
  try {
    const bookings = await prisma.booking.findMany({
      where: { status: 'PENDING' },
      include: {
        service: true,
        patient: true
      },
      orderBy: { createdAt: 'desc' }
    });

    res.json({ success: true, bookings });
  } catch (error) {
    console.error('Fetch Available Bookings Error:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
};

export const acceptBooking = async (req: Request, res: Response): Promise<void> => {
  try {
    const id = req.params.id as string;
    // @ts-ignore
    const nurseId = req.user?.userId;

    if (!nurseId) {
      res.status(401).json({ success: false, message: 'Unauthorized' });
      return;
    }

    const booking = await prisma.booking.update({
      where: { id },
      data: {
        nurseId,
        status: 'ACCEPTED'
      }
    });

    try {
      const io = require('../socket').getIO();
      // Notify the specific patient
      io.to(`patient_${booking.patientId}`).emit('booking_accepted', booking);
      // Also broadcast to other nurses to remove it from their available list
      io.to('nurses').emit('booking_removed', booking.id);
    } catch (socketError) {
      console.error('Socket error on accept booking:', socketError);
    }

    res.json({ success: true, booking });
  } catch (error) {
    console.error('Accept Booking Error:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
};

export const completeBooking = async (req: Request, res: Response): Promise<void> => {
  try {
    const id = req.params.id as string;
    
    const booking = await prisma.booking.update({
      where: { id },
      data: {
        status: 'COMPLETED'
      }
    });

    res.json({ success: true, booking });
  } catch (error) {
    console.error('Complete Booking Error:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
};

export const getBooking = async (req: Request, res: Response): Promise<void> => {
  try {
    const id = req.params.id as string;
    const booking = await prisma.booking.findUnique({
      where: { id },
      include: {
        service: true,
        nurse: true,
        patient: true,
        treatmentReport: true,
        review: true
      }
    });

    if (!booking) {
      res.status(404).json({ success: false, message: 'Booking not found' });
      return;
    }
    res.json({ success: true, booking });
  } catch (error) {
    console.error('Get Booking Error:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
};

export const cancelAssignment = async (req: Request, res: Response): Promise<void> => {
  try {
    const id = req.params.id as string;
    
    // Reset the booking to PENDING and remove the nurse
    const booking = await prisma.booking.update({
      where: { id },
      data: {
        status: 'PENDING',
        nurseId: null
      }
    });

    res.json({ success: true, booking });
  } catch (error) {
    console.error('Cancel Assignment Error:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
};

export const getNearbyNurses = async (req: Request, res: Response): Promise<void> => {
  try {
    const nurses = await prisma.user.findMany({
      where: {
        role: 'NURSE',
        isVerified: true,
        isBlacklisted: false,
        currentLat: { not: null },
        currentLng: { not: null },
      },
      select: {
        id: true,
        name: true,
        skills: true,
        experience: true,
        rating: true,
        currentLat: true,
        currentLng: true,
        updatedAt: true,
      },
      orderBy: { updatedAt: 'desc' },
    });

    const formatted = nurses.map((n) => ({
      id: n.id,
      nurseId: n.id,
      name: n.name || 'Certified Nurse',
      skills: n.skills || 'Registered Nurse',
      experience: n.experience || 1,
      rating: n.rating || 4.8,
      latitude: n.currentLat!,
      longitude: n.currentLng!,
      updatedAt: n.updatedAt,
    }));

    res.json({ success: true, nurses: formatted });
  } catch (error) {
    console.error('Get Nearby Nurses Error:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
};

export const updateNurseLocation = async (req: Request, res: Response): Promise<void> => {
  try {
    // @ts-ignore
    const nurseId = req.user?.userId;
    const { lat, lng, latitude, longitude, offline, address } = req.body;

    if (!nurseId) {
      res.status(401).json({ success: false, message: 'Unauthorized' });
      return;
    }

    if (offline) {
      await prisma.user.update({
        where: { id: nurseId },
        data: { currentLat: null, currentLng: null }
      });
      try {
        const io = require('../socket').getIO();
        io.to('global_patients').emit('nearby_nurse_offline', { nurseId });
      } catch (socketError) {
        console.error('Socket error on offline broadcast:', socketError);
      }
      res.json({ success: true });
      return;
    }

    const rawLat = lat !== undefined ? lat : latitude;
    const rawLng = lng !== undefined ? lng : longitude;
    const nextLat = rawLat !== undefined && rawLat !== null && String(rawLat).trim() !== '' ? Number(rawLat) : NaN;
    const nextLng = rawLng !== undefined && rawLng !== null && String(rawLng).trim() !== '' ? Number(rawLng) : NaN;

    if (!Number.isFinite(nextLat) || !Number.isFinite(nextLng)) {
      res.status(400).json({ success: false, message: 'Valid lat and lng are required' });
      return;
    }

    const updateData: Record<string, any> = { currentLat: nextLat, currentLng: nextLng };
    if (typeof address === 'string' && address.trim()) {
      updateData.address = address.trim();
    }

    const updatedUser = await prisma.user.update({
      where: { id: nurseId },
      data: updateData
    });

    if (updatedUser.isVerified && !updatedUser.isBlacklisted) {
      try {
        const io = require('../socket').getIO();
        io.to('global_patients').emit('nearby_nurse_update', {
          nurseId: updatedUser.id,
          name: updatedUser.name || 'Certified Nurse',
          skills: updatedUser.skills || 'Registered Nurse',
          experience: updatedUser.experience || 1,
          rating: updatedUser.rating || 4.8,
          latitude: nextLat,
          longitude: nextLng
        });
      } catch (socketError) {
        console.error('Socket error on location broadcast:', socketError);
      }
    }

    res.json({ success: true, user: updatedUser });
  } catch (error) {
    console.error('Update Nurse Location Error:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
};

export const createTreatmentReport = async (req: Request, res: Response): Promise<void> => {
  try {
    const id = req.params.id as string; // booking id
    const { bp, pulse, temperature, procedureDone, medicinesGiven, woundImageUrls, notes, patientSignatureUrl } = req.body;

    const report = await prisma.treatmentReport.create({
      data: {
        bookingId: id,
        bp, pulse, temperature, procedureDone, medicinesGiven, woundImageUrls, notes, patientSignatureUrl
      }
    });

    // Also mark booking as COMPLETED
    const updatedBooking = await prisma.booking.update({
      where: { id },
      data: { status: 'COMPLETED' }
    });

    if (updatedBooking.patientId && (bp || pulse || temperature)) {
      try {
        const io = require('../socket').getIO();
        io.to(`patient_${updatedBooking.patientId}`).emit('vitals_update', {
          userId: updatedBooking.patientId,
          deviceName: 'Nurse Clinical Checkup',
          bp: bp || null,
          hr: pulse ? Number(pulse) : null,
          temp: temperature || null,
          recordedAt: new Date().toISOString(),
        });
      } catch {}
    }

    res.json({ success: true, report });
  } catch (error) {
    console.error('Create Treatment Report Error:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
};

export const createReview = async (req: Request, res: Response): Promise<void> => {
  try {
    const { bookingId, nurseId, rating, comment } = req.body;

    const review = await prisma.review.create({
      data: { bookingId, nurseId, rating, comment }
    });

    // Recalculate average rating for the nurse
    const allReviews = await prisma.review.findMany({ where: { nurseId } });
    const avgRating = allReviews.reduce((acc, curr) => acc + curr.rating, 0) / allReviews.length;

    await prisma.user.update({
      where: { id: nurseId },
      data: { rating: avgRating }
    });

    res.json({ success: true, review });
  } catch (error) {
    console.error('Create Review Error:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
};
