import { Request, Response } from 'express';
import Razorpay from 'razorpay';
import crypto from 'crypto';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const DEFAULT_TEST_KEY_ID = 'rzp_test_Sz6YLxjYCLroG8';
const DEFAULT_TEST_KEY_SECRET = '9FWAwfTmUQzK6pA0duywNKKa';

const getRazorpayClient = () => {
  const envId = (process.env.RAZORPAY_KEY_ID || '').trim();
  const envSecret = (process.env.RAZORPAY_KEY_SECRET || '').trim();
  const hasValidEnvPair =
    Boolean(envId) &&
    Boolean(envSecret) &&
    !envId.includes('xxxx') &&
    !envSecret.includes('xxxx');

  const keyId = hasValidEnvPair ? envId : DEFAULT_TEST_KEY_ID;
  const keySecret = hasValidEnvPair ? envSecret : DEFAULT_TEST_KEY_SECRET;
  return { client: new Razorpay({ key_id: keyId, key_secret: keySecret }), keyId, keySecret };
};

const verifyRazorpaySignature = (orderId: string, paymentId: string, signature: string, keySecret: string): boolean => {
  if (!orderId || !paymentId || !signature) return false;
  const expected = crypto.createHmac('sha256', keySecret).update(`${orderId}|${paymentId}`).digest('hex');
  return expected === signature;
};

export const createOrder = async (req: Request, res: Response) => {
  try {
    const { amount } = req.body;

    if (!amount || Number(amount) <= 0) {
      return res.status(400).json({ error: 'Valid amount is required' });
    }

    const options = {
      amount: Math.round(Number(amount) * 100),
      currency: 'INR',
      receipt: `receipt_order_${Date.now()}`,
    };

    try {
      const { client, keyId } = getRazorpayClient();
      const order = await client.orders.create(options);
      res.json({ ...order, keyId });
    } catch (razorpayError: any) {
      console.error('Razorpay API Error:', razorpayError);
      const reason = razorpayError?.error?.description || razorpayError?.message || 'Please check your API keys.';
      res.status(500).json({ error: `Razorpay rejected the request: ${reason}` });
    }
  } catch (error) {
    console.error('Payment Error:', error);
    res.status(500).json({ error: 'Failed to create payment order' });
  }
};

export const verifyPayment = async (req: Request, res: Response) => {
  try {
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body;
    const { keySecret } = getRazorpayClient();

    if (!verifyRazorpaySignature(razorpay_order_id, razorpay_payment_id, razorpay_signature, keySecret)) {
      return res.status(400).json({ success: false, error: 'Invalid Razorpay signature' });
    }

    res.json({ success: true, message: 'Payment verified successfully' });
  } catch (error) {
    res.status(500).json({ success: false, error: 'Payment verification failed' });
  }
};

export const getWallet = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.userId;
    if (!userId) {
      return res.status(401).json({ success: false, message: 'Unauthorized' });
    }

    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { walletBalance: true, isSubscribed: true },
    });

    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    res.json({ success: true, walletBalance: user.walletBalance || 0, isSubscribed: user.isSubscribed });
  } catch (error) {
    console.error('Get Wallet Error:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch wallet balance' });
  }
};

export const topupWallet = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.userId;
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature, amount } = req.body;

    if (!userId) {
      return res.status(401).json({ success: false, message: 'Unauthorized' });
    }

    const { client, keySecret } = getRazorpayClient();
    if (!verifyRazorpaySignature(razorpay_order_id, razorpay_payment_id, razorpay_signature, keySecret)) {
      return res.status(400).json({ success: false, message: 'Payment signature verification failed' });
    }

    // Fetch authoritative order amount from Razorpay (in paise)
    const order = await client.orders.fetch(razorpay_order_id);
    const verifiedAmount = order && typeof order.amount === 'number' ? order.amount / 100 : Number(amount);

    if (!verifiedAmount || verifiedAmount <= 0) {
      return res.status(400).json({ success: false, message: 'Invalid top-up amount' });
    }

    const updated = await prisma.user.update({
      where: { id: userId },
      data: { walletBalance: { increment: verifiedAmount } },
      select: { id: true, walletBalance: true, isSubscribed: true },
    });

    res.json({ success: true, walletBalance: updated.walletBalance, message: `₹${verifiedAmount} added to your wallet.` });
  } catch (error) {
    console.error('Top-up Wallet Error:', error);
    res.status(500).json({ success: false, message: 'Failed to verify wallet top-up' });
  }
};

export const subscribeCarePlus = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.userId;
    const { paymentMethod, razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body;
    const CARE_PLUS_PRICE = 499;

    if (!userId) {
      return res.status(401).json({ success: false, message: 'Unauthorized' });
    }

    if (paymentMethod === 'wallet') {
      const result = await prisma.$transaction(async (tx) => {
        const currentUser = await tx.user.findUnique({ where: { id: userId } });
        if (!currentUser) throw new Error('User not found');
        if ((currentUser.walletBalance || 0) < CARE_PLUS_PRICE) {
          throw new Error('Insufficient wallet balance');
        }
        return tx.user.update({
          where: { id: userId },
          data: {
            walletBalance: { decrement: CARE_PLUS_PRICE },
            isSubscribed: true,
          },
        });
      });
      return res.json({ success: true, user: result, walletBalance: result.walletBalance, isSubscribed: true });
    }

    const { client, keySecret } = getRazorpayClient();
    if (!verifyRazorpaySignature(razorpay_order_id, razorpay_payment_id, razorpay_signature, keySecret)) {
      return res.status(400).json({ success: false, message: 'Care+ payment verification failed' });
    }

    const order = await client.orders.fetch(razorpay_order_id);
    if (!order || Number(order.amount) < CARE_PLUS_PRICE * 100) {
      return res.status(400).json({ success: false, message: 'Care+ order amount mismatch' });
    }

    const updated = await prisma.user.update({
      where: { id: userId },
      data: { isSubscribed: true },
    });

    res.json({ success: true, user: updated, isSubscribed: true, message: 'NurseGo Care+ activated!' });
  } catch (error: any) {
    console.error('Subscribe Care+ Error:', error);
    res.status(400).json({ success: false, message: error?.message || 'Failed to activate Care+' });
  }
};

export const getPaymentStatus = async (_req: Request, res: Response) => {
  const envId = (process.env.RAZORPAY_KEY_ID || '').trim();
  const envSecret = (process.env.RAZORPAY_KEY_SECRET || '').trim();
  const hasEnvPair =
    Boolean(envId) &&
    Boolean(envSecret) &&
    !envId.includes('xxxx') &&
    !envSecret.includes('xxxx');

  const { keyId } = getRazorpayClient();
  res.json({
    success: true,
    usingEnvKeys: hasEnvPair,
    keyPrefix: keyId.slice(0, 14),
    mode: keyId.startsWith('rzp_live_') ? 'live' : 'test',
  });
};
