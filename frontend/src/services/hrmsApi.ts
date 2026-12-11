import { api } from './api';

export interface PaginatedResult<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface HrmsPolicySettingsDTO {
  id: string;
  workspaceId: string;
  officeName: string;
  officeLatitude: number;
  officeLongitude: number;
  geofenceRadiusMeters: number;
  enforceGeofence: boolean;
  requireFaceVerification: boolean;
  shiftStartTime: string;
  shiftEndTime: string;
  lateGraceMinutes: number;
  requiredDailyHours: number;
  halfDayHoursThreshold: number;
  workingDaysCsv: string;
  faceMatchThreshold: number;
  timezone: string;
}

export interface BiometricStatusDTO {
  userId: string;
  employeeName: string;
  employeeCode: string | null;
  departmentName: string | null;
  roleName: string;
  enrolled: boolean;
  descriptorCount: number;
  consentAccepted: boolean;
}

export interface AttendanceRecordDTO {
  id: string;
  dateKey: string;
  checkInTime: string | null;
  checkOutTime: string | null;
  status: 'PRESENT' | 'LATE' | 'HALF_DAY' | 'ABSENT' | 'ON_LEAVE' | 'HOLIDAY' | 'WEEKEND';
  workHours: number;
  overtimeHours: number;
  isLate: boolean;
  lateByMinutes: number;
  checkInDistanceMeters: number | null;
  geoVerified: boolean;
  faceMatched: boolean;
  notes: string;
  correctionStatus: 'NONE' | 'PENDING' | 'APPROVED' | 'REJECTED';
}

export interface AttendanceWorkspaceResponse {
  employee: {
    id: string;
    name: string;
    email: string;
    employeeCode: string | null;
    departmentName: string | null;
    roleTitle: string;
  };
  today: AttendanceRecordDTO | null;
  history: PaginatedResult<AttendanceRecordDTO>;
  calendarRecords: AttendanceRecordDTO[];
  holidays?: HolidayDTO[];
  policy: HrmsPolicySettingsDTO;
  biometricStatus: BiometricStatusDTO;
  todayDateKey: string;
}

export type LeaveType = 'CL' | 'SL' | 'EL' | 'COMP_OFF' | 'LOP';
export type LeaveStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED';

export interface LeaveBalanceDTO {
  year: number;
  clTotal: number;
  clUsed: number;
  clRemaining: number;
  slTotal: number;
  slUsed: number;
  slRemaining: number;
  elTotal: number;
  elUsed: number;
  elRemaining: number;
  compOffTotal: number;
  compOffUsed: number;
  compOffRemaining: number;
  lopUsed: number;
}

export interface LeaveRequestDTO {
  id: string;
  leaveType: LeaveType;
  fromDate: string;
  toDate: string;
  totalDays: number;
  isHalfDay: boolean;
  reason: string;
  status: LeaveStatus;
  reviewComment: string;
  createdAt: string;
}

export interface HolidayDTO {
  id: string;
  name: string;
  dateKey: string;
  type: 'NATIONAL' | 'COMPANY' | 'REGIONAL' | 'OPTIONAL';
  description: string;
  isOptional: boolean;
}

export interface CompanyEventDTO {
  id: string;
  title: string;
  description: string;
  eventType: string;
  startDateKey: string;
  startTime: string;
  endDateKey: string;
  endTime: string;
  isAllDay: boolean;
  location: string;
}

export interface HrAnnouncementDTO {
  id: string;
  title: string;
  content: string;
  priority: 'LOW' | 'NORMAL' | 'HIGH' | 'URGENT';
  targetRole: string;
  targetDepartmentName: string | null;
  isPinned: boolean;
  expiresAt: string | null;
  publishedByName: string;
  createdAt: string;
  readByMe: boolean;
}

export interface LivenessTelemetryInput {
  framesAnalyzed: number;
  motionScore: number;
  challengeType: 'SMILE_OR_TURN' | 'NONE';
  challengeObserved: boolean;
  clientConfidence?: number;
}

export const hrmsApi = {
  async getAttendanceWorkspace(params?: {
    monthKey?: string;
    page?: number;
    pageSize?: number;
  }): Promise<AttendanceWorkspaceResponse> {
    const res = await api.get('/hrms/attendance', { params });
    return res.data.data;
  },

  async checkIn(payload: {
    latitude: number | null;
    longitude: number | null;
    descriptor: number[] | null;
    livenessTelemetry?: LivenessTelemetryInput;
    notes?: string;
  }): Promise<AttendanceRecordDTO> {
    const res = await api.post('/hrms/attendance/check-in', payload);
    return res.data.data;
  },

  async checkOut(payload: {
    latitude: number | null;
    longitude: number | null;
    descriptor: number[] | null;
    livenessTelemetry?: LivenessTelemetryInput;
    notes?: string;
  }): Promise<AttendanceRecordDTO> {
    const res = await api.post('/hrms/attendance/check-out', payload);
    return res.data.data;
  },

  async submitCorrection(payload: {
    attendanceId: string;
    requestedCheckInTime?: string | null;
    requestedCheckOutTime?: string | null;
    reason: string;
  }) {
    const res = await api.post('/hrms/attendance/correction', payload);
    return res.data.data;
  },

  async getLeavesWorkspace(params?: {
    page?: number;
    pageSize?: number;
  }): Promise<{
    balance: LeaveBalanceDTO;
    requests: PaginatedResult<LeaveRequestDTO>;
    holidays: HolidayDTO[];
    year: number;
  }> {
    const res = await api.get('/hrms/leaves', { params });
    return res.data.data;
  },

  async applyLeave(payload: {
    leaveType: LeaveType;
    fromDateKey: string;
    toDateKey: string;
    isHalfDay: boolean;
    reason: string;
  }): Promise<LeaveRequestDTO> {
    const res = await api.post('/hrms/leaves', { action: 'apply', ...payload });
    return res.data.data;
  },

  async cancelLeave(leaveId: string): Promise<LeaveRequestDTO> {
    const res = await api.post('/hrms/leaves', { action: 'cancel', leaveId });
    return res.data.data;
  },

  async getHolidaysEvents(year?: number): Promise<{
    year: number;
    todayDateKey: string;
    holidays: HolidayDTO[];
    events: CompanyEventDTO[];
  }> {
    const res = await api.get('/hrms/holidays-events', {
      params: year ? { year } : undefined,
    });
    return res.data.data;
  },

  async getAnnouncements(): Promise<HrAnnouncementDTO[]> {
    const res = await api.get('/hrms/announcements');
    return res.data.data;
  },

  async markAnnouncementRead(announcementId: string): Promise<void> {
    await api.post('/hrms/announcements/read', { announcementId });
  },

  async syncAllEmployees(): Promise<{
    totalUsers: number;
    createdCount: number;
    existingCount: number;
  }> {
    const res = await api.post('/hrms/sync-employees');
    return res.data.data;
  },
};
