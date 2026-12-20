import { Request, Response } from 'express';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export const getAddresses = async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = (req as any).user?.userId;
    if (!userId) {
      res.status(401).json({ success: false, message: 'Unauthorized' });
      return;
    }

    const addresses = await prisma.savedAddress.findMany({
      where: { userId },
      orderBy: [{ isDefault: 'desc' }, { createdAt: 'desc' }],
    });

    res.json({ success: true, addresses });
  } catch (error) {
    console.error('Get Addresses Error:', error);
    res.status(500).json({ success: false, message: 'Failed to load addresses' });
  }
};

export const createAddress = async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = (req as any).user?.userId;
    const { label, addressLine, landmark, latitude, longitude, isDefault } = req.body;

    if (!userId) {
      res.status(401).json({ success: false, message: 'Unauthorized' });
      return;
    }
    if (!addressLine?.trim()) {
      res.status(400).json({ success: false, message: 'Address line is required' });
      return;
    }

    if (isDefault) {
      await prisma.savedAddress.updateMany({
        where: { userId },
        data: { isDefault: false },
      });
    }

    const address = await prisma.savedAddress.create({
      data: {
        userId,
        label: label?.trim() || 'Home',
        addressLine: addressLine.trim(),
        landmark: landmark?.trim() || null,
        latitude: typeof latitude === 'number' ? latitude : null,
        longitude: typeof longitude === 'number' ? longitude : null,
        isDefault: Boolean(isDefault),
      },
    });

    res.json({ success: true, address });
  } catch (error) {
    console.error('Create Address Error:', error);
    res.status(500).json({ success: false, message: 'Failed to save address' });
  }
};

export const deleteAddress = async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = (req as any).user?.userId;
    const id = String(req.params.id);

    if (!userId) {
      res.status(401).json({ success: false, message: 'Unauthorized' });
      return;
    }

    await prisma.savedAddress.deleteMany({
      where: { id, userId },
    });

    res.json({ success: true, message: 'Address deleted' });
  } catch (error) {
    console.error('Delete Address Error:', error);
    res.status(500).json({ success: false, message: 'Failed to delete address' });
  }
};
