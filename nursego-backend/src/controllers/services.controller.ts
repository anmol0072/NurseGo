import { Request, Response } from 'express';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export const getServices = async (req: Request, res: Response): Promise<void> => {
  try {
    const services = await prisma.service.findMany();
    res.json({ success: true, data: services });
  } catch (error) {
    console.error('Error fetching services:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

export const addService = async (req: Request, res: Response): Promise<void> => {
  try {
    const { name, basePrice, baseDistance, extraPerKm, taxRate } = req.body;
    
    const newService = await prisma.service.create({
      data: {
        name: String(name).trim(),
        basePrice: parseFloat(basePrice) || 0,
        baseDistance: baseDistance !== undefined ? parseFloat(baseDistance) : 4,
        extraPerKm: extraPerKm !== undefined ? parseFloat(extraPerKm) : 12,
        taxRate: taxRate !== undefined ? parseFloat(taxRate) : 0.18,
      }
    });
    
    res.json({ success: true, message: 'Service added successfully', data: newService });
  } catch (error) {
    console.error('Error adding service:', error);
    res.status(500).json({ success: false, message: 'Failed to add service' });
  }
};

export const updateService = async (req: Request, res: Response): Promise<void> => {
  try {
    const id = String(req.params.id);
    const { name, basePrice, baseDistance, extraPerKm, taxRate } = req.body;

    const data: Record<string, any> = {};
    if (name !== undefined) data.name = String(name).trim();
    if (basePrice !== undefined) data.basePrice = parseFloat(basePrice);
    if (baseDistance !== undefined) data.baseDistance = parseFloat(baseDistance);
    if (extraPerKm !== undefined) data.extraPerKm = parseFloat(extraPerKm);
    if (taxRate !== undefined) data.taxRate = parseFloat(taxRate);

    const updated = await prisma.service.update({
      where: { id },
      data,
    });

    res.json({ success: true, message: 'Service updated successfully', data: updated });
  } catch (error) {
    console.error('Error updating service:', error);
    res.status(500).json({ success: false, message: 'Failed to update service' });
  }
};

export const deleteService = async (req: Request, res: Response): Promise<void> => {
  try {
    const id = req.params.id as string;
    
    // Check if the service is linked to any bookings
    const bookingsCount = await prisma.booking.count({ where: { serviceId: id } });
    if (bookingsCount > 0) {
      res.status(400).json({ success: false, message: 'Cannot delete service because it is linked to existing bookings. Please hide it instead.' });
      return;
    }

    await prisma.service.delete({ where: { id } });
    res.json({ success: true, message: 'Service deleted successfully' });
  } catch (error) {
    console.error('Error deleting service:', error);
    res.status(500).json({ success: false, message: 'Failed to delete service' });
  }
};
