import { Router } from 'express';
import { createBooking, getPatientBookings, getNurseBookings, getRecordsCount, getAvailableBookings, getNearbyNurses, acceptBooking, completeBooking, getBooking, cancelAssignment, updateNurseLocation, createTreatmentReport, createReview } from '../controllers/bookings.controller';
import { authMiddleware } from '../middlewares/auth.middleware';

const router = Router();

router.post('/', createBooking);
router.get('/patient', authMiddleware, getPatientBookings);
router.get('/nurse', authMiddleware, getNurseBookings);
router.get('/records-count', authMiddleware, getRecordsCount);
router.get('/nearby-nurses', getNearbyNurses);
router.get('/available', authMiddleware, getAvailableBookings);
router.get('/:id', authMiddleware, getBooking);

// Nurse Routes
router.post('/:id/accept', authMiddleware, acceptBooking);
router.post('/:id/complete', authMiddleware, completeBooking);
router.post('/:id/cancel-assignment', authMiddleware, cancelAssignment);
router.post('/location', authMiddleware, updateNurseLocation);

// Reports & Reviews
router.post('/:id/report', authMiddleware, createTreatmentReport);
router.post('/:id/review', authMiddleware, createReview);

export default router;
