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
  deleteUserByAdmin,
  geocodeAddress,
  getAllBookings,
  updateBookingByAdmin,
  deleteBookingByAdmin,
  getAllTelehealth,
  updateTelehealthByAdmin,
  deleteTelehealthByAdmin,
  getAllReviews,
  deleteReviewByAdmin,
  getAllDocuments,
  deleteDocumentByAdmin,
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
router.delete('/users/:id', adminAuthMiddleware, deleteUserByAdmin);
router.get('/geocode', adminAuthMiddleware, geocodeAddress);
router.get('/bookings', adminAuthMiddleware, getAllBookings);
router.patch('/bookings/:id', adminAuthMiddleware, updateBookingByAdmin);
router.delete('/bookings/:id', adminAuthMiddleware, deleteBookingByAdmin);
router.get('/telehealth', adminAuthMiddleware, getAllTelehealth);
router.patch('/telehealth/:id', adminAuthMiddleware, updateTelehealthByAdmin);
router.delete('/telehealth/:id', adminAuthMiddleware, deleteTelehealthByAdmin);
router.get('/reviews', adminAuthMiddleware, getAllReviews);
router.delete('/reviews/:id', adminAuthMiddleware, deleteReviewByAdmin);
router.get('/documents', adminAuthMiddleware, getAllDocuments);
router.delete('/documents/:id', adminAuthMiddleware, deleteDocumentByAdmin);

export default router;
