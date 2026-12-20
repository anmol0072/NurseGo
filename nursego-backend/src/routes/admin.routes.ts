import { Router } from 'express';
import {
  adminLogin,
  getOverview,
  getPendingNurses,
  getAllNurses,
  getAllPatients,
  verifyNurse,
  updateNurseStatus,
  updateUserByAdmin,
  geocodeAddress,
  getAllBookings,
  getAllTelehealth,
} from '../controllers/admin.controller';
import { adminAuthMiddleware } from '../middlewares/auth.middleware';

const router = Router();

router.post('/login', adminLogin);
router.get('/overview', adminAuthMiddleware, getOverview);
router.get('/patients', adminAuthMiddleware, getAllPatients);
router.get('/nurses', adminAuthMiddleware, getAllNurses);
router.get('/nurses/pending', adminAuthMiddleware, getPendingNurses);
router.put('/nurses/:id/verify', adminAuthMiddleware, verifyNurse);
router.put('/nurses/:id/status', adminAuthMiddleware, updateNurseStatus);
router.patch('/users/:id', adminAuthMiddleware, updateUserByAdmin);
router.get('/geocode', adminAuthMiddleware, geocodeAddress);
router.get('/bookings', adminAuthMiddleware, getAllBookings);
router.get('/telehealth', adminAuthMiddleware, getAllTelehealth);

export default router;
