import { Request, Response } from 'express';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export const getFamilyMembers = async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = (req as any).user?.userId;
    if (!userId) {
      res.status(401).json({ success: false, message: 'Unauthorized' });
      return;
    }

    const members = await prisma.familyMember.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
    });

    // Attach real latest booking/report info if linked to a real user account
    const enriched = await Promise.all(
      members.map(async (m) => {
        if (!m.linkedUserId) {
          return { ...m, activeBooking: null, lastVisit: 'No visits yet', reportsCount: 0 };
        }

        const bookings = await prisma.booking.findMany({
          where: { patientId: m.linkedUserId },
          include: { service: true, treatmentReport: true },
          orderBy: { createdAt: 'desc' },
          take: 5,
        });

        const activeBooking = bookings.find((b) => b.status === 'PENDING' || b.status === 'ACCEPTED') || null;
        const lastCompleted = bookings.find((b) => b.status === 'COMPLETED') || bookings[0];
        const reportsCount = bookings.filter((b) => b.treatmentReport || b.prescriptionUrl).length;

        return {
          ...m,
          activeBooking,
          lastVisit: lastCompleted ? new Date(lastCompleted.createdAt).toLocaleDateString() : 'No visits yet',
          reportsCount,
        };
      })
    );

    res.json({ success: true, members: enriched });
  } catch (error) {
    console.error('Get Family Members Error:', error);
    res.status(500).json({ success: false, message: 'Failed to load family members' });
  }
};

export const addFamilyMember = async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = (req as any).user?.userId;
    const { name, relation, phone, uhid } = req.body;

    if (!userId) {
      res.status(401).json({ success: false, message: 'Unauthorized' });
      return;
    }
    if (!name?.trim() || !relation?.trim()) {
      res.status(400).json({ success: false, message: 'Name and relation are required' });
      return;
    }

    let linkedUserId: string | null = null;
    if (uhid?.trim() || phone?.trim()) {
      const match = await prisma.user.findFirst({
        where: {
          OR: [
            uhid?.trim() ? { uhid: uhid.trim() } : undefined,
            phone?.trim() ? { phone: phone.trim() } : undefined,
            phone?.trim() ? { phone: phone.trim().startsWith('+') ? phone.trim() : `+91${phone.trim()}` } : undefined,
          ].filter(Boolean) as any,
        },
        select: { id: true },
      });
      if (match) linkedUserId = match.id;
    }

    const member = await prisma.familyMember.create({
      data: {
        userId,
        name: name.trim(),
        relation: relation.trim(),
        phone: phone?.trim() || null,
        uhid: uhid?.trim() || null,
        linkedUserId,
      },
    });

    res.json({ success: true, member });
  } catch (error) {
    console.error('Add Family Member Error:', error);
    res.status(500).json({ success: false, message: 'Failed to add family member' });
  }
};

export const deleteFamilyMember = async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = (req as any).user?.userId;
    const id = String(req.params.id);

    if (!userId) {
      res.status(401).json({ success: false, message: 'Unauthorized' });
      return;
    }

    await prisma.familyMember.deleteMany({
      where: { id, userId },
    });

    res.json({ success: true, message: 'Family member removed' });
  } catch (error) {
    console.error('Delete Family Member Error:', error);
    res.status(500).json({ success: false, message: 'Failed to remove family member' });
  }
};
