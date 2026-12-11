import { Request, Response, NextFunction } from 'express';
import {
  callHrmsIntegrationApi,
  HrmsIntegrationError,
  resolveAndEnsureCrmUserForHrms,
  syncAllCrmUsersToHrms,
} from '../services/hrmsClient.service';

function handleHrmsControllerError(res: Response, err: unknown, next: NextFunction) {
  if (err instanceof HrmsIntegrationError) {
    return res.status(err.status).json({
      success: false,
      message: err.message,
      errorCode: 'HRMS_INTEGRATION_ERROR',
    });
  }
  return next(err);
}

export async function getMyHrmsAttendance(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const profile = await resolveAndEnsureCrmUserForHrms(
      req.user!.id,
      (req as any).userRole
    );
    const data = await callHrmsIntegrationApi({
      method: 'GET',
      pathname: '/api/integrations/hrms/attendance',
      query: {
        email: profile.email,
        name: profile.name,
        crmRole: profile.crmRole,
        monthKey: typeof req.query.monthKey === 'string' ? req.query.monthKey : undefined,
        fromDateKey: typeof req.query.fromDateKey === 'string' ? req.query.fromDateKey : undefined,
        toDateKey: typeof req.query.toDateKey === 'string' ? req.query.toDateKey : undefined,
        page: typeof req.query.page === 'string' ? req.query.page : undefined,
        pageSize: typeof req.query.pageSize === 'string' ? req.query.pageSize : undefined,
      },
    });
    return res.json({ success: true, data });
  } catch (err) {
    return handleHrmsControllerError(res, err, next);
  }
}

export async function postHrmsCheckIn(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const profile = await resolveAndEnsureCrmUserForHrms(
      req.user!.id,
      (req as any).userRole
    );
    const data = await callHrmsIntegrationApi({
      method: 'POST',
      pathname: '/api/integrations/hrms/attendance/check-in',
      body: {
        ...req.body,
        email: profile.email,
        name: profile.name,
        crmRole: profile.crmRole,
      },
    });
    return res.json({ success: true, data });
  } catch (err) {
    return handleHrmsControllerError(res, err, next);
  }
}

export async function postHrmsCheckOut(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const profile = await resolveAndEnsureCrmUserForHrms(
      req.user!.id,
      (req as any).userRole
    );
    const data = await callHrmsIntegrationApi({
      method: 'POST',
      pathname: '/api/integrations/hrms/attendance/check-out',
      body: {
        ...req.body,
        email: profile.email,
        name: profile.name,
        crmRole: profile.crmRole,
      },
    });
    return res.json({ success: true, data });
  } catch (err) {
    return handleHrmsControllerError(res, err, next);
  }
}

export async function postHrmsAttendanceCorrection(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const profile = await resolveAndEnsureCrmUserForHrms(
      req.user!.id,
      (req as any).userRole
    );
    const data = await callHrmsIntegrationApi({
      method: 'POST',
      pathname: '/api/integrations/hrms/attendance/correction',
      body: {
        ...req.body,
        email: profile.email,
        name: profile.name,
        crmRole: profile.crmRole,
      },
    });
    return res.json({ success: true, data });
  } catch (err) {
    return handleHrmsControllerError(res, err, next);
  }
}

export async function getMyHrmsLeaves(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const profile = await resolveAndEnsureCrmUserForHrms(
      req.user!.id,
      (req as any).userRole
    );
    const data = await callHrmsIntegrationApi({
      method: 'GET',
      pathname: '/api/integrations/hrms/leaves',
      query: {
        email: profile.email,
        name: profile.name,
        crmRole: profile.crmRole,
        page: typeof req.query.page === 'string' ? req.query.page : undefined,
        pageSize: typeof req.query.pageSize === 'string' ? req.query.pageSize : undefined,
      },
    });
    return res.json({ success: true, data });
  } catch (err) {
    return handleHrmsControllerError(res, err, next);
  }
}

export async function postMyHrmsLeaveAction(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const profile = await resolveAndEnsureCrmUserForHrms(
      req.user!.id,
      (req as any).userRole
    );
    const data = await callHrmsIntegrationApi({
      method: 'POST',
      pathname: '/api/integrations/hrms/leaves',
      body: {
        ...req.body,
        email: profile.email,
        name: profile.name,
        crmRole: profile.crmRole,
      },
    });
    return res.json({ success: true, data });
  } catch (err) {
    return handleHrmsControllerError(res, err, next);
  }
}

export async function getHrmsHolidaysEvents(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const profile = await resolveAndEnsureCrmUserForHrms(
      req.user!.id,
      (req as any).userRole
    );
    const data = await callHrmsIntegrationApi({
      method: 'GET',
      pathname: '/api/integrations/hrms/holidays-events',
      query: {
        email: profile.email,
        name: profile.name,
        crmRole: profile.crmRole,
        year: typeof req.query.year === 'string' ? req.query.year : undefined,
      },
    });
    return res.json({ success: true, data });
  } catch (err) {
    return handleHrmsControllerError(res, err, next);
  }
}

export async function getHrmsAnnouncements(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const profile = await resolveAndEnsureCrmUserForHrms(
      req.user!.id,
      (req as any).userRole
    );
    const data = await callHrmsIntegrationApi({
      method: 'GET',
      pathname: '/api/integrations/hrms/announcements',
      query: {
        email: profile.email,
        name: profile.name,
        crmRole: profile.crmRole,
      },
    });
    return res.json({ success: true, data });
  } catch (err) {
    return handleHrmsControllerError(res, err, next);
  }
}

export async function postHrmsAnnouncementRead(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const profile = await resolveAndEnsureCrmUserForHrms(
      req.user!.id,
      (req as any).userRole
    );
    const data = await callHrmsIntegrationApi({
      method: 'POST',
      pathname: '/api/integrations/hrms/announcements',
      body: {
        email: profile.email,
        name: profile.name,
        crmRole: profile.crmRole,
        announcementId: req.body?.announcementId,
      },
    });
    return res.json({ success: true, data });
  } catch (err) {
    return handleHrmsControllerError(res, err, next);
  }
}

export async function postSyncAllCrmEmployeesToHrms(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const userRole = (req as any).userRole as string | undefined;
    const email = (req.user?.email || '').toLowerCase();
    const isAdminOrHr =
      ['Super Admin', 'Admin', 'Manager', 'HR', 'HR Manager', 'HR Executive'].includes(
        userRole || ''
      ) ||
      ['shivam.arthaventures@gmail.com', 'shivamthakur12012@gmail.com'].includes(email);

    if (!isAdminOrHr) {
      return res.status(403).json({
        success: false,
        message: 'Only CRM Admin, Manager, or HR roles can trigger full employee sync.',
        errorCode: 'FORBIDDEN',
      });
    }

    const result = await syncAllCrmUsersToHrms();
    return res.json({ success: true, data: result });
  } catch (err) {
    return handleHrmsControllerError(res, err, next);
  }
}
