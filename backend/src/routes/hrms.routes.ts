import { Router } from 'express';
import { authenticate } from '../middleware/auth.middleware';
import { tenantIsolation } from '../middleware/tenant.middleware';
import {
  getHrmsAnnouncements,
  getHrmsHolidaysEvents,
  getMyHrmsAttendance,
  getMyHrmsLeaves,
  postHrmsAnnouncementRead,
  postHrmsAttendanceCorrection,
  postHrmsCheckIn,
  postHrmsCheckOut,
  postMyHrmsLeaveAction,
  postSyncAllCrmEmployeesToHrms,
} from '../controllers/hrms.controller';

const router = Router();

router.use(authenticate, tenantIsolation);

router.get('/attendance', getMyHrmsAttendance);
router.post('/attendance/check-in', postHrmsCheckIn);
router.post('/attendance/check-out', postHrmsCheckOut);
router.post('/attendance/correction', postHrmsAttendanceCorrection);

router.get('/leaves', getMyHrmsLeaves);
router.post('/leaves', postMyHrmsLeaveAction);

router.get('/holidays-events', getHrmsHolidaysEvents);

router.get('/announcements', getHrmsAnnouncements);
router.post('/announcements/read', postHrmsAnnouncementRead);

router.post('/sync-employees', postSyncAllCrmEmployeesToHrms);

export default router;
