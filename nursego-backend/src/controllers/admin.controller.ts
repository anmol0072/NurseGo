import { Request, Response } from 'express';
import { PrismaClient } from '@prisma/client';
import jwt from 'jsonwebtoken';

const prisma = new PrismaClient();
const JWT_SECRET = process.env.JWT_SECRET || 'nursenow_super_secret_key_2026';

export const adminLogin = async (req: Request, res: Response): Promise<void> => {
  try {
    const { email, password } = req.body;
    const expectedEmail = (process.env.ADMIN_EMAIL || 'admin@nursego.com').toLowerCase();
    const expectedPassword = process.env.ADMIN_PASSWORD || 'NurseGoAdmin@2026';

    if (!email || !password) {
      res.status(400).json({ success: false, message: 'Email and password are required' });
      return;
    }

    if (email.trim().toLowerCase() !== expectedEmail || password !== expectedPassword) {
      res.status(401).json({ success: false, message: 'Invalid admin email or password' });
      return;
    }

    const token = jwt.sign({ role: 'ADMIN', email: expectedEmail }, JWT_SECRET, { expiresIn: '30d' });
    res.json({ success: true, token, admin: { email: expectedEmail, name: 'NurseGo Super Admin' } });
  } catch (error) {
    console.error('Admin Login Error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

export const getOverview = async (req: Request, res: Response): Promise<void> => {
  try {
    const [
      totalPatients,
      totalNurses,
      pendingNurses,
      verifiedNurses,
      totalBookings,
      completedBookings,
      pendingTelehealth,
      revenueAgg,
      totalServices,
    ] = await Promise.all([
      prisma.user.count({ where: { role: 'PATIENT' } }),
      prisma.user.count({ where: { role: 'NURSE' } }),
      prisma.user.count({ where: { role: 'NURSE', isVerified: false } }),
      prisma.user.count({ where: { role: 'NURSE', isVerified: true } }),
      prisma.booking.count(),
      prisma.booking.count({ where: { status: 'COMPLETED' } }),
      prisma.telehealthConsult.count({ where: { status: 'PENDING' } }),
      prisma.booking.aggregate({ _sum: { totalAmount: true } }),
      prisma.service.count(),
    ]);

    res.json({
      success: true,
      data: {
        totalPatients,
        totalNurses,
        pendingNurses,
        verifiedNurses,
        totalBookings,
        completedBookings,
        pendingTelehealth,
        totalServices,
        totalRevenue: revenueAgg._sum.totalAmount || 0,
      },
    });
  } catch (error) {
    console.error('Admin Overview Error:', error);
    res.status(500).json({ success: false, message: 'Failed to load overview' });
  }
};

export const getPendingNurses = async (req: Request, res: Response): Promise<void> => {
  try {
    const pendingNurses = await prisma.user.findMany({
      where: {
        role: 'NURSE',
        isVerified: false,
      },
      select: {
        id: true,
        name: true,
        phone: true,
        email: true,
        incRegistrationNumber: true,
        experience: true,
        skills: true,
        address: true,
        currentLat: true,
        currentLng: true,
        createdAt: true,
        documents: true,
      },
      orderBy: { createdAt: 'desc' },
    });
    res.json({ success: true, data: pendingNurses });
  } catch (error) {
    console.error('Error fetching pending nurses:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

export const getAllNurses = async (req: Request, res: Response): Promise<void> => {
  try {
    const nurses = await prisma.user.findMany({
      where: { role: 'NURSE' },
      select: {
        id: true,
        name: true,
        phone: true,
        email: true,
        incRegistrationNumber: true,
        experience: true,
        rating: true,
        skills: true,
        address: true,
        isVerified: true,
        backgroundVerified: true,
        isBlacklisted: true,
        currentLat: true,
        currentLng: true,
        createdAt: true,
        updatedAt: true,
        documents: true,
        _count: { select: { nurseBookings: true, nurseConsults: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
    res.json({ success: true, data: nurses });
  } catch (error) {
    console.error('Error fetching nurses:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

export const getAllPatients = async (req: Request, res: Response): Promise<void> => {
  try {
    const patients = await prisma.user.findMany({
      where: { role: 'PATIENT' },
      select: {
        id: true,
        name: true,
        phone: true,
        email: true,
        role: true,
        uhid: true,
        age: true,
        gender: true,
        address: true,
        bloodType: true,
        allergies: true,
        weight: true,
        abhaId: true,
        isSubscribed: true,
        isBlacklisted: true,
        walletBalance: true,
        createdAt: true,
        updatedAt: true,
        savedAddresses: true,
        _count: { select: { patientBookings: true, patientConsults: true, documents: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
    res.json({ success: true, data: patients });
  } catch (error) {
    console.error('Error fetching patients:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

export const verifyNurse = async (req: Request, res: Response): Promise<void> => {
  try {
    const id = String(req.params.id);

    const updatedNurse = await prisma.user.update({
      where: { id },
      data: { isVerified: true, backgroundVerified: true, isBlacklisted: false },
    });

    res.json({ success: true, message: 'Nurse verified successfully', data: updatedNurse });
  } catch (error) {
    console.error('Error verifying nurse:', error);
    res.status(500).json({ success: false, message: 'Failed to verify nurse' });
  }
};

export const updateNurseStatus = async (req: Request, res: Response): Promise<void> => {
  try {
    const id = String(req.params.id);
    const { isVerified, backgroundVerified, isBlacklisted } = req.body;

    const data: Record<string, any> = {};
    if (typeof isVerified === 'boolean') data.isVerified = isVerified;
    if (typeof backgroundVerified === 'boolean') data.backgroundVerified = backgroundVerified;
    if (typeof isBlacklisted === 'boolean') data.isBlacklisted = isBlacklisted;
    if (isBlacklisted === true) {
      data.currentLat = null;
      data.currentLng = null;
    }

    const updated = await prisma.user.update({ where: { id }, data });
    if (updated.role === 'NURSE') {
      try {
        const io = require('../socket').getIO();
        if (updated.isVerified && !updated.isBlacklisted && typeof updated.currentLat === 'number' && typeof updated.currentLng === 'number') {
          io.to('global_patients').emit('nearby_nurse_update', {
            nurseId: updated.id,
            name: updated.name || 'Certified Nurse',
            skills: updated.skills || 'Registered Nurse',
            experience: updated.experience || 1,
            rating: updated.rating || 4.8,
            latitude: updated.currentLat,
            longitude: updated.currentLng,
          });
        } else {
          io.to('global_patients').emit('nearby_nurse_offline', { nurseId: updated.id });
        }
      } catch {}
    }
    res.json({ success: true, data: updated });
  } catch (error) {
    console.error('Update Nurse Status Error:', error);
    res.status(500).json({ success: false, message: 'Failed to update nurse status' });
  }
};

export const updateUserByAdmin = async (req: Request, res: Response): Promise<void> => {
  try {
    const id = String(req.params.id);
    const {
      name,
      email,
      phone,
      role,
      address,
      currentLat,
      currentLng,
      isSubscribed,
      walletBalance,
      isVerified,
      isBlacklisted,
      skills,
      experience,
      incRegistrationNumber,
      bloodType,
      allergies,
      weight,
    } = req.body;

    const data: Record<string, any> = {};
    if (name !== undefined) data.name = name || null;
    if (email !== undefined) data.email = email?.trim() || null;
    if (phone !== undefined) data.phone = phone?.trim() || null;
    if (role !== undefined) data.role = role;
    if (address !== undefined) data.address = address?.trim() || null;
    if (currentLat !== undefined) {
      data.currentLat = currentLat === null || currentLat === '' ? null : Number(currentLat);
    }
    if (currentLng !== undefined) {
      data.currentLng = currentLng === null || currentLng === '' ? null : Number(currentLng);
    }
    if (typeof isSubscribed === 'boolean') data.isSubscribed = isSubscribed;
    if (walletBalance !== undefined && walletBalance !== '') data.walletBalance = Number(walletBalance);
    if (typeof isVerified === 'boolean') data.isVerified = isVerified;
    if (typeof isBlacklisted === 'boolean') {
      data.isBlacklisted = isBlacklisted;
      if (isBlacklisted) {
        data.currentLat = null;
        data.currentLng = null;
      }
    }
    if (skills !== undefined) data.skills = skills || null;
    if (experience !== undefined && experience !== '') data.experience = Number(experience);
    if (incRegistrationNumber !== undefined) data.incRegistrationNumber = incRegistrationNumber?.trim() || null;
    if (bloodType !== undefined) data.bloodType = bloodType || null;
    if (allergies !== undefined) data.allergies = allergies || null;
    if (weight !== undefined) data.weight = weight || null;

    const updated = await prisma.user.update({ where: { id }, data });

    // Broadcast live location update or offline removal to Patient maps when nurse coordinates change
    if (updated.role === 'NURSE' && (currentLat !== undefined || currentLng !== undefined || isVerified !== undefined || isBlacklisted !== undefined)) {
      try {
        const io = require('../socket').getIO();
        if (updated.isVerified && !updated.isBlacklisted && typeof updated.currentLat === 'number' && typeof updated.currentLng === 'number') {
          io.to('global_patients').emit('nearby_nurse_update', {
            nurseId: updated.id,
            name: updated.name || 'Certified Nurse',
            skills: updated.skills || 'Registered Nurse',
            experience: updated.experience || 1,
            rating: updated.rating || 4.8,
            latitude: updated.currentLat,
            longitude: updated.currentLng,
          });
        } else {
          io.to('global_patients').emit('nearby_nurse_offline', { nurseId: updated.id });
        }
      } catch (socketError) {
        console.error('Socket broadcast error on admin update:', socketError);
      }
    }

    res.json({ success: true, data: updated });
  } catch (error: any) {
    console.error('Admin Update User Error:', error);
    res.status(500).json({ success: false, message: error?.message || 'Failed to update user' });
  }
};

export const geocodeAddress = async (req: Request, res: Response): Promise<void> => {
  try {
    const query = String(req.query.address || '').trim();
    if (!query) {
      res.status(400).json({ success: false, message: 'Address query is required' });
      return;
    }

    const url = `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(query)}`;
    const response = await fetch(url, {
      headers: { 'User-Agent': 'NurseGoAdmin/1.0 (nursegohealthcarecompany@gmail.com)' },
    });
    const results = (await response.json()) as any[];
    if (!Array.isArray(results) || results.length === 0) {
      res.status(404).json({ success: false, message: 'Could not find coordinates for that address' });
      return;
    }

    res.json({
      success: true,
      lat: parseFloat(results[0].lat),
      lng: parseFloat(results[0].lon),
      displayName: results[0].display_name,
    });
  } catch (error) {
    console.error('Geocode Error:', error);
    res.status(500).json({ success: false, message: 'Geocoding failed' });
  }
};

export const getAllBookings = async (req: Request, res: Response): Promise<void> => {
  try {
    const bookings = await prisma.booking.findMany({
      include: {
        patient: { select: { id: true, name: true, phone: true, email: true } },
        nurse: { select: { id: true, name: true, phone: true } },
        service: true,
        treatmentReport: true,
      },
      orderBy: { createdAt: 'desc' },
      take: 200,
    });
    res.json({ success: true, data: bookings });
  } catch (error) {
    console.error('Admin Bookings Error:', error);
    res.status(500).json({ success: false, message: 'Failed to load bookings' });
  }
};

export const getAllTelehealth = async (req: Request, res: Response): Promise<void> => {
  try {
    const consults = await prisma.telehealthConsult.findMany({
      include: {
        patient: { select: { id: true, name: true, phone: true, email: true } },
        nurse: { select: { id: true, name: true, phone: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 200,
    });
    res.json({ success: true, data: consults });
  } catch (error) {
    console.error('Admin Telehealth Error:', error);
    res.status(500).json({ success: false, message: 'Failed to load telehealth consults' });
  }
};

export const deleteUserByAdmin = async (req: Request, res: Response): Promise<void> => {
  try {
    const id = String(req.params.id);
    await prisma.$transaction(async (tx) => {
      await tx.booking.updateMany({ where: { nurseId: id }, data: { nurseId: null } });
      await tx.telehealthConsult.updateMany({ where: { nurseId: id }, data: { nurseId: null } });

      const patientBookings = await tx.booking.findMany({ where: { patientId: id }, select: { id: true } });
      const bookingIds = patientBookings.map((b) => b.id);
      if (bookingIds.length > 0) {
        await tx.treatmentReport.deleteMany({ where: { bookingId: { in: bookingIds } } });
        await tx.review.deleteMany({ where: { bookingId: { in: bookingIds } } });
        await tx.booking.deleteMany({ where: { id: { in: bookingIds } } });
      }

      await tx.telehealthConsult.deleteMany({ where: { patientId: id } });
      await tx.review.deleteMany({ where: { nurseId: id } });
      await tx.document.deleteMany({ where: { userId: id } });
      await tx.savedAddress.deleteMany({ where: { userId: id } });
      await tx.familyMember.deleteMany({ where: { userId: id } });
      await tx.user.delete({ where: { id } });
    });

    try {
      const io = require('../socket').getIO();
      io.to('global_patients').emit('nearby_nurse_offline', { nurseId: id });
    } catch {}

    res.json({ success: true, message: 'User removed permanently' });
  } catch (error: any) {
    console.error('Admin Delete User Error:', error);
    res.status(500).json({ success: false, message: error?.message || 'Failed to remove user' });
  }
};

export const updateBookingByAdmin = async (req: Request, res: Response): Promise<void> => {
  try {
    const id = String(req.params.id);
    const { status, paymentStatus, paymentMethod, nurseId, totalAmount, address, scheduledDate, scheduledTime } = req.body;
    const data: Record<string, any> = {};
    if (status !== undefined) data.status = status;
    if (paymentStatus !== undefined) data.paymentStatus = paymentStatus;
    if (paymentMethod !== undefined) data.paymentMethod = paymentMethod || null;
    if (nurseId !== undefined) data.nurseId = nurseId || null;
    if (totalAmount !== undefined && totalAmount !== '') data.totalAmount = Number(totalAmount);
    if (address !== undefined) data.address = address || null;
    if (scheduledDate !== undefined) data.scheduledDate = scheduledDate || null;
    if (scheduledTime !== undefined) data.scheduledTime = scheduledTime || null;

    const updated = await prisma.booking.update({
      where: { id },
      data,
      include: {
        patient: { select: { id: true, name: true, phone: true, email: true } },
        nurse: { select: { id: true, name: true, phone: true } },
        service: true,
      },
    });

    if (updated.status === 'CANCELLED' || updated.status === 'ACCEPTED') {
      try {
        const io = require('../socket').getIO();
        io.to('nurses').emit('booking_removed', updated.id);
      } catch {}
    }

    res.json({ success: true, data: updated });
  } catch (error: any) {
    console.error('Admin Update Booking Error:', error);
    res.status(500).json({ success: false, message: error?.message || 'Failed to update booking' });
  }
};

export const deleteBookingByAdmin = async (req: Request, res: Response): Promise<void> => {
  try {
    const id = String(req.params.id);
    await prisma.$transaction(async (tx) => {
      await tx.treatmentReport.deleteMany({ where: { bookingId: id } });
      await tx.review.deleteMany({ where: { bookingId: id } });
      await tx.booking.delete({ where: { id } });
    });
    res.json({ success: true, message: 'Booking deleted' });
  } catch (error: any) {
    console.error('Admin Delete Booking Error:', error);
    res.status(500).json({ success: false, message: error?.message || 'Failed to delete booking' });
  }
};

export const updateTelehealthByAdmin = async (req: Request, res: Response): Promise<void> => {
  try {
    const id = String(req.params.id);
    const { status, nurseId, advice, nurseNotes, preferredDate, preferredSlot } = req.body;
    const data: Record<string, any> = {};
    if (status !== undefined) data.status = status;
    if (nurseId !== undefined) data.nurseId = nurseId || null;
    if (advice !== undefined) data.advice = advice || null;
    if (nurseNotes !== undefined) data.nurseNotes = nurseNotes || null;
    if (preferredDate !== undefined) data.preferredDate = preferredDate;
    if (preferredSlot !== undefined) data.preferredSlot = preferredSlot;

    const updated = await prisma.telehealthConsult.update({
      where: { id },
      data,
      include: {
        patient: { select: { id: true, name: true, phone: true, email: true } },
        nurse: { select: { id: true, name: true, phone: true } },
      },
    });

    try {
      const io = require('../socket').getIO();
      io.emit('telehealth_updated', updated);
    } catch {}

    res.json({ success: true, data: updated });
  } catch (error: any) {
    console.error('Admin Update Telehealth Error:', error);
    res.status(500).json({ success: false, message: error?.message || 'Failed to update consultation' });
  }
};

export const deleteTelehealthByAdmin = async (req: Request, res: Response): Promise<void> => {
  try {
    const id = String(req.params.id);
    await prisma.telehealthConsult.delete({ where: { id } });
    res.json({ success: true, message: 'Consultation deleted' });
  } catch (error: any) {
    console.error('Admin Delete Telehealth Error:', error);
    res.status(500).json({ success: false, message: error?.message || 'Failed to delete consultation' });
  }
};

export const getAllReviews = async (req: Request, res: Response): Promise<void> => {
  try {
    const reviews = await prisma.review.findMany({
      include: {
        nurse: { select: { id: true, name: true, email: true } },
        booking: {
          select: {
            id: true,
            service: { select: { name: true } },
            patient: { select: { id: true, name: true, phone: true } },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
      take: 200,
    });
    res.json({ success: true, data: reviews });
  } catch (error) {
    console.error('Admin Reviews Error:', error);
    res.status(500).json({ success: false, message: 'Failed to load reviews' });
  }
};

export const deleteReviewByAdmin = async (req: Request, res: Response): Promise<void> => {
  try {
    const id = String(req.params.id);
    const review = await prisma.review.findUnique({ where: { id } });
    if (!review) {
      res.status(404).json({ success: false, message: 'Review not found' });
      return;
    }
    await prisma.review.delete({ where: { id } });
    const remaining = await prisma.review.findMany({ where: { nurseId: review.nurseId }, select: { rating: true } });
    const avg = remaining.length > 0 ? remaining.reduce((sum, r) => sum + r.rating, 0) / remaining.length : 0;
    await prisma.user.update({ where: { id: review.nurseId }, data: { rating: avg } });
    res.json({ success: true, message: 'Review deleted' });
  } catch (error: any) {
    console.error('Admin Delete Review Error:', error);
    res.status(500).json({ success: false, message: error?.message || 'Failed to delete review' });
  }
};

export const getAllDocuments = async (req: Request, res: Response): Promise<void> => {
  try {
    const docs = await prisma.document.findMany({
      include: {
        user: { select: { id: true, name: true, role: true, email: true, phone: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 200,
    });
    res.json({ success: true, data: docs });
  } catch (error) {
    console.error('Admin Documents Error:', error);
    res.status(500).json({ success: false, message: 'Failed to load documents' });
  }
};

export const deleteDocumentByAdmin = async (req: Request, res: Response): Promise<void> => {
  try {
    const id = String(req.params.id);
    await prisma.document.delete({ where: { id } });
    res.json({ success: true, message: 'Document deleted' });
  } catch (error: any) {
    console.error('Admin Delete Document Error:', error);
    res.status(500).json({ success: false, message: error?.message || 'Failed to delete document' });
  }
};
