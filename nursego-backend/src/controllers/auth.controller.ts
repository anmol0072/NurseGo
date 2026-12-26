import { Request, Response } from 'express';
import { PrismaClient } from '@prisma/client';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import twilio from 'twilio';

const prisma = new PrismaClient();
const JWT_SECRET = process.env.JWT_SECRET || 'nursenow_super_secret_key_2026';

let twilioClient: any = null;
const getTwilioClient = () => {
  if (!twilioClient) {
    twilioClient = twilio(process.env.TWILIO_ACCOUNT_SID, process.env.TWILIO_AUTH_TOKEN);
  }
  return twilioClient;
};

export const register = async (req: Request, res: Response): Promise<void> => {
  try {
    const { name, email, phone, role, password, age, gender, address, currentLat, currentLng } = req.body;

    if (!password) {
      res.status(400).json({ success: false, message: 'Password is required' });
      return;
    }

    // Convert empty strings to null to prevent unique constraint errors
    const normalizedEmail = email?.trim() === '' ? null : email?.trim();
    const normalizedPhone = phone?.trim() === '' ? null : phone?.trim();

    // Check if user exists
    const existingUser = await prisma.user.findFirst({
      where: {
        OR: [
          { email: normalizedEmail || undefined },
          { phone: normalizedPhone || undefined }
        ].filter(condition => Object.values(condition)[0] !== undefined)
      }
    });

    if (existingUser && (normalizedEmail || normalizedPhone)) {
      res.status(400).json({ success: false, message: 'User with this email or phone already exists' });
      return;
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(password, 10);
    const generatedUhid = `NN-${Math.random().toString(36).substring(2, 8).toUpperCase()}`;

    const parsedAge = age !== undefined && age !== null && String(age).trim() !== '' && Number.isFinite(Number(age)) ? Number(age) : null;
    const parsedLat = currentLat !== undefined && currentLat !== null && String(currentLat).trim() !== '' && Number.isFinite(Number(currentLat)) ? Number(currentLat) : null;
    const parsedLng = currentLng !== undefined && currentLng !== null && String(currentLng).trim() !== '' && Number.isFinite(Number(currentLng)) ? Number(currentLng) : null;

    // Create user
    const newUser = await prisma.user.create({
      data: {
        name,
        email: normalizedEmail,
        phone: normalizedPhone,
        role: role || 'PATIENT',
        password: hashedPassword,
        uhid: generatedUhid,
        age: parsedAge,
        gender: gender?.trim() || null,
        address: address?.trim() || null,
        currentLat: parsedLat,
        currentLng: parsedLng,
      }
    });

    const token = jwt.sign({ userId: newUser.id, role: newUser.role }, JWT_SECRET, { expiresIn: '365d' });

    res.json({ success: true, message: 'Registration successful', token, user: newUser });
  } catch (error) {
    console.error('Registration Error:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
};

export const login = async (req: Request, res: Response): Promise<void> => {
  try {
    const { identifier, password } = req.body;

    if (!identifier || !password) {
      res.status(400).json({ success: false, message: 'Identifier and password are required' });
      return;
    }

    const isEmail = identifier.includes('@');
    const normalizedId = isEmail ? identifier.toLowerCase().trim() : identifier.trim();

    let whereClause = {};
    if (isEmail) {
      whereClause = { email: normalizedId };
    } else {
      whereClause = {
        OR: [
          { phone: normalizedId },
          { phone: normalizedId.startsWith('+') ? normalizedId : `+91${normalizedId}` },
          { phone: normalizedId.replace(/^\+91/, '') }
        ]
      };
    }

    const user = await prisma.user.findFirst({
      where: whereClause
    });

    if (!user) {
      res.status(404).json({ success: false, message: 'User not found. Please register first.' });
      return;
    }

    if (!user.password) {
      res.status(401).json({ success: false, message: 'You registered via Google. Please use Continue with Google.' });
      return;
    }

    const isMatch = await bcrypt.compare(password, user.password);

    if (!isMatch) {
      res.status(401).json({ success: false, message: 'Invalid credentials' });
      return;
    }

    if (user.isBlacklisted) {
      res.status(403).json({ success: false, message: 'Account suspended by admin. Contact support.' });
      return;
    }

    const token = jwt.sign({ userId: user.id, role: user.role }, JWT_SECRET, { expiresIn: '7d' });

    res.json({ success: true, message: 'Login successful', token, user });
  } catch (error) {
    console.error('Login Error:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
};

export const googleLogin = async (req: Request, res: Response): Promise<void> => {
  try {
    const { googleId, email, name, role } = req.body;

    if (!googleId || !email) {
      res.status(400).json({ success: false, message: 'Google ID and email are required' });
      return;
    }

    let user = await prisma.user.findFirst({
      where: {
        OR: [
          { googleId },
          { email }
        ]
      }
    });

    if (!user) {
      // Create new user via Google
      user = await prisma.user.create({
        data: {
          googleId,
          email,
          name: name || 'Google User',
          role: role || 'PATIENT',
        }
      });
    } else if (!user.googleId) {
      // Link Google account to existing email user
      user = await prisma.user.update({
        where: { id: user.id },
        data: { googleId }
      });
    }

    if (user.isBlacklisted) {
      res.status(403).json({ success: false, message: 'Account suspended by admin. Contact support.' });
      return;
    }

    const token = jwt.sign({ userId: user.id, role: user.role }, JWT_SECRET, { expiresIn: '365d' });

    res.json({ success: true, message: 'Google login successful', token, user });
  } catch (error) {
    console.error('Google Login Error:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
};

export const me = async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = (req as any).user?.userId;
    if (!userId) {
      res.status(401).json({ success: false, message: 'Unauthorized' });
      return;
    }

    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) {
      res.status(404).json({ success: false, message: 'User not found' });
      return;
    }

    res.json({ success: true, user });
  } catch (error) {
    console.error('Fetch me error:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
};

export const updateMe = async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = (req as any).user?.userId;
    if (!userId) {
      res.status(401).json({ success: false, message: 'Unauthorized' });
      return;
    }

    const { name, phone, email, age, gender, address, bloodType, allergies, weight, abhaId, skills, experience, incRegistrationNumber, currentLat, currentLng } = req.body;

    const data: Record<string, any> = {};
    if (name !== undefined) data.name = String(name).trim();
    if (phone !== undefined) data.phone = phone ? String(phone).trim() : null;
    if (email !== undefined) data.email = email ? String(email).trim().toLowerCase() : null;
    if (age !== undefined) data.age = age ? Number(age) : null;
    if (gender !== undefined) data.gender = gender || null;
    if (address !== undefined) data.address = String(address).trim() || null;
    if (bloodType !== undefined) data.bloodType = bloodType || null;
    if (allergies !== undefined) data.allergies = allergies || null;
    if (weight !== undefined) data.weight = weight || null;
    if (abhaId !== undefined) data.abhaId = abhaId?.trim() || null;
    if (skills !== undefined) data.skills = skills || null;
    if (experience !== undefined) data.experience = experience ? Number(experience) : null;
    if (incRegistrationNumber !== undefined) data.incRegistrationNumber = incRegistrationNumber?.trim() || null;
    if (currentLat !== undefined) {
      data.currentLat = currentLat === null || currentLat === '' ? null : Number(currentLat);
    }
    if (currentLng !== undefined) {
      data.currentLng = currentLng === null || currentLng === '' ? null : Number(currentLng);
    }

    const existing = await prisma.user.findUnique({ where: { id: userId }, select: { uhid: true } });
    if (existing && !existing.uhid) {
      data.uhid = `NN-${Math.random().toString(36).substring(2, 8).toUpperCase()}`;
    }

    const user = await prisma.user.update({
      where: { id: userId },
      data,
    });

    if (user.role === 'NURSE' && (currentLat !== undefined || currentLng !== undefined)) {
      try {
        const io = require('../socket').getIO();
        if (user.isVerified && !user.isBlacklisted && typeof user.currentLat === 'number' && typeof user.currentLng === 'number') {
          io.to('global_patients').emit('nearby_nurse_update', {
            nurseId: user.id,
            name: user.name || 'Certified Nurse',
            skills: user.skills || 'Registered Nurse',
            experience: user.experience || 1,
            rating: user.rating || 4.8,
            latitude: user.currentLat,
            longitude: user.currentLng,
          });
        } else {
          io.to('global_patients').emit('nearby_nurse_offline', { nurseId: user.id });
        }
      } catch {}
    }

    res.json({ success: true, user });
  } catch (error: any) {
    console.error('Update me error:', error);
    if (error?.code === 'P2002') {
      res.status(409).json({ success: false, message: 'This email address or phone number is already linked to another account.' });
      return;
    }
    res.status(500).json({ success: false, message: error?.message || 'Failed to update profile' });
  }
};

export const sendOtp = async (req: Request, res: Response): Promise<void> => {
  try {
    const { phone } = req.body;
    if (!phone) {
      res.status(400).json({ success: false, message: 'Phone number is required' });
      return;
    }
    
    const formattedPhone = phone.startsWith('+') ? phone : `+91${phone}`;
    
    // Bypass Twilio if credentials are not set (for testing)
    if (!process.env.TWILIO_ACCOUNT_SID || !process.env.TWILIO_VERIFY_SERVICE_SID) {
      console.log(`[TEST MODE] OTP requested for ${formattedPhone}. Use 123456 to verify.`);
      res.json({ success: true, message: 'OTP sent successfully (Test Mode)' });
      return;
    }

    const twilioClient = getTwilioClient();

    await twilioClient.verify.v2.services(process.env.TWILIO_VERIFY_SERVICE_SID)
      .verifications
      .create({ to: formattedPhone, channel: 'sms' });

    res.json({ success: true, message: 'OTP sent successfully' });
  } catch (error: any) {
    console.error('Error sending OTP:', error);
    res.status(500).json({ success: false, message: error.message || 'Failed to send OTP' });
  }
};

export const verifyOtp = async (req: Request, res: Response): Promise<void> => {
  try {
    const { phone, code, role } = req.body;
    if (!phone || !code) {
      res.status(400).json({ success: false, message: 'Phone and code are required' });
      return;
    }

    const formattedPhone = phone.startsWith('+') ? phone : `+91${phone}`;
    
    // Bypass Twilio if credentials are not set (for testing)
    if (!process.env.TWILIO_ACCOUNT_SID || !process.env.TWILIO_VERIFY_SERVICE_SID) {
      if (code !== '123456') {
        res.status(400).json({ success: false, message: 'Invalid OTP (Test Mode expects 123456)' });
        return;
      }
    } else {
      const twilioClient = getTwilioClient();
      const verificationCheck = await twilioClient.verify.v2.services(process.env.TWILIO_VERIFY_SERVICE_SID!)
        .verificationChecks
        .create({ to: formattedPhone, code });

      if (verificationCheck.status !== 'approved') {
        res.status(400).json({ success: false, message: 'Invalid or expired OTP' });
        return;
      }
    }

    let user = await prisma.user.findFirst({ 
      where: { 
        OR: [
          { phone: formattedPhone },
          { phone: phone },
          { phone: phone.replace(/^\+91/, '') }
        ]
      } 
    });
    
    if (!user) {
      user = await prisma.user.create({
        data: {
          phone: formattedPhone,
          role: role || 'PATIENT',
          name: 'New User'
        }
      });
    }

    if (user.isBlacklisted) {
      res.status(403).json({ success: false, message: 'Account suspended by admin. Contact support.' });
      return;
    }

    const token = jwt.sign({ userId: user.id, role: user.role }, process.env.JWT_SECRET || 'nursenow_super_secret_key_2026', { expiresIn: '365d' });
    res.json({ success: true, message: 'OTP verified successfully', token, user });
  } catch (error: any) {
    console.error('Error verifying OTP:', error);
    res.status(500).json({ success: false, message: error.message || 'Failed to verify OTP' });
  }
};
