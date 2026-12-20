import { Request, Response } from 'express';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export const createTelehealthRequest = async (req: Request, res: Response): Promise<void> => {
  try {
    const patientId = (req as any).user?.userId;
    const { symptoms, prescriptionUrl, preferredDate, preferredSlot } = req.body;

    if (!patientId) {
      res.status(401).json({ success: false, message: 'Unauthorized' });
      return;
    }
    if (!symptoms?.trim() || !preferredDate || !preferredSlot) {
      res.status(400).json({ success: false, message: 'Symptoms, preferred date, and time slot are required' });
      return;
    }

    const roomCode = `NurseGo-${Date.now().toString(36)}-${Math.random().toString(36).substring(2, 6)}`;

    const consult = await prisma.telehealthConsult.create({
      data: {
        patientId,
        symptoms: symptoms.trim(),
        prescriptionUrl: prescriptionUrl || null,
        preferredDate,
        preferredSlot,
        status: 'PENDING',
        meetingRoom: roomCode,
      },
      include: {
        patient: { select: { id: true, name: true, phone: true, uhid: true, bloodType: true, allergies: true } },
        nurse: { select: { id: true, name: true, phone: true, skills: true, experience: true, rating: true, incRegistrationNumber: true } },
      },
    });

    try {
      const io = require('../socket').getIO();
      io.to('nurses').emit('new_telehealth_request', consult);
    } catch (e) {
      console.error('Socket emit error on telehealth create:', e);
    }

    res.json({ success: true, consult });
  } catch (error) {
    console.error('Create Telehealth Error:', error);
    res.status(500).json({ success: false, message: 'Failed to create telehealth request' });
  }
};

export const getPatientTelehealthRequests = async (req: Request, res: Response): Promise<void> => {
  try {
    const patientId = (req as any).user?.userId;
    if (!patientId) {
      res.status(401).json({ success: false, message: 'Unauthorized' });
      return;
    }

    const consults = await prisma.telehealthConsult.findMany({
      where: { patientId },
      include: {
        nurse: { select: { id: true, name: true, phone: true, skills: true, experience: true, rating: true, incRegistrationNumber: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    res.json({ success: true, consults });
  } catch (error) {
    console.error('Get Patient Telehealth Error:', error);
    res.status(500).json({ success: false, message: 'Failed to load telehealth requests' });
  }
};

export const getNurseTelehealthRequests = async (req: Request, res: Response): Promise<void> => {
  try {
    const nurseId = (req as any).user?.userId;
    if (!nurseId) {
      res.status(401).json({ success: false, message: 'Unauthorized' });
      return;
    }

    const consults = await prisma.telehealthConsult.findMany({
      where: {
        OR: [{ status: 'PENDING' }, { nurseId }],
      },
      include: {
        patient: { select: { id: true, name: true, phone: true, uhid: true, bloodType: true, allergies: true, age: true, gender: true } },
        nurse: { select: { id: true, name: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    res.json({ success: true, consults });
  } catch (error) {
    console.error('Get Nurse Telehealth Error:', error);
    res.status(500).json({ success: false, message: 'Failed to load telehealth requests' });
  }
};

export const acceptTelehealthRequest = async (req: Request, res: Response): Promise<void> => {
  try {
    const id = String(req.params.id);
    const nurseId = (req as any).user?.userId;
    if (!nurseId) {
      res.status(401).json({ success: false, message: 'Unauthorized' });
      return;
    }

    const existing = await prisma.telehealthConsult.findUnique({ where: { id } });
    if (!existing) {
      res.status(404).json({ success: false, message: 'Consult request not found' });
      return;
    }
    if (existing.status !== 'PENDING' && existing.nurseId !== nurseId) {
      res.status(409).json({ success: false, message: 'Request already accepted by another nurse' });
      return;
    }

    const updated = await prisma.telehealthConsult.update({
      where: { id },
      data: { nurseId, status: 'ACCEPTED' },
      include: {
        patient: { select: { id: true, name: true, phone: true, uhid: true, bloodType: true, allergies: true } },
        nurse: { select: { id: true, name: true, phone: true, skills: true, experience: true, rating: true, incRegistrationNumber: true } },
      },
    });

    try {
      const io = require('../socket').getIO();
      io.to(`patient_${updated.patientId}`).emit('telehealth_updated', updated);
      io.to('nurses').emit('telehealth_updated', updated);
    } catch (e) {}

    res.json({ success: true, consult: updated });
  } catch (error) {
    console.error('Accept Telehealth Error:', error);
    res.status(500).json({ success: false, message: 'Failed to accept telehealth request' });
  }
};

export const startTelehealthCall = async (req: Request, res: Response): Promise<void> => {
  try {
    const id = String(req.params.id);
    const nurseId = (req as any).user?.userId;
    if (!nurseId) {
      res.status(401).json({ success: false, message: 'Unauthorized' });
      return;
    }

    const updated = await prisma.telehealthConsult.update({
      where: { id },
      data: { nurseId, status: 'IN_CALL' },
      include: {
        patient: { select: { id: true, name: true, phone: true, uhid: true } },
        nurse: { select: { id: true, name: true, phone: true, skills: true, experience: true, rating: true, incRegistrationNumber: true } },
      },
    });

    try {
      const io = require('../socket').getIO();
      io.to(`patient_${updated.patientId}`).emit('telehealth_updated', updated);
    } catch (e) {}

    res.json({ success: true, consult: updated });
  } catch (error) {
    console.error('Start Telehealth Call Error:', error);
    res.status(500).json({ success: false, message: 'Failed to start telehealth call' });
  }
};

export const completeTelehealthRequest = async (req: Request, res: Response): Promise<void> => {
  try {
    const id = String(req.params.id);
    const nurseId = (req as any).user?.userId;
    const { nurseNotes, advice } = req.body;

    if (!nurseId) {
      res.status(401).json({ success: false, message: 'Unauthorized' });
      return;
    }

    const updated = await prisma.telehealthConsult.update({
      where: { id },
      data: {
        status: 'COMPLETED',
        nurseNotes: nurseNotes || null,
        advice: advice || null,
      },
      include: {
        patient: { select: { id: true, name: true, phone: true, uhid: true } },
        nurse: { select: { id: true, name: true, phone: true, skills: true, experience: true, rating: true, incRegistrationNumber: true } },
      },
    });

    try {
      const io = require('../socket').getIO();
      io.to(`patient_${updated.patientId}`).emit('telehealth_updated', updated);
    } catch (e) {}

    res.json({ success: true, consult: updated });
  } catch (error) {
    console.error('Complete Telehealth Error:', error);
    res.status(500).json({ success: false, message: 'Failed to complete telehealth consult' });
  }
};
