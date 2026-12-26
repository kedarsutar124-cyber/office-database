export type RoleId = 'admin' | 'hr' | 'manager' | 'employee';

export type Department =
  | 'Engineering'
  | 'Product'
  | 'Design'
  | 'Sales'
  | 'Operations'
  | 'People & Finance';

export type EmploymentStatus = 'Active' | 'Remote' | 'On Leave' | 'Offboarded';

export type EmploymentType = 'Full-time' | 'Part-time' | 'Contract';

export type AttendanceStatus =
  | 'Present'
  | 'Remote'
  | 'Late'
  | 'On Break'
  | 'On Leave'
  | 'Absent'
  | 'Clocked Out';

export type WorkMode = 'Office' | 'Remote';

export type PayrollStatus = 'Draft' | 'Processing' | 'Disbursed';

export type LeaveType = 'Annual' | 'Sick' | 'Personal' | 'Parental';

export type LeaveStatus = 'Pending' | 'Approved' | 'Rejected';

export type NavSection =
  | 'overview'
  | 'employees'
  | 'attendance'
  | 'payroll'
  | 'performance'
  | 'access';

export type PermissionKey =
  | 'employees.viewAll'
  | 'employees.viewSensitive'
  | 'employees.create'
  | 'employees.edit'
  | 'employees.offboard'
  | 'attendance.viewAll'
  | 'attendance.override'
  | 'attendance.approveLeave'
  | 'payroll.viewAll'
  | 'payroll.edit'
  | 'payroll.disburse'
  | 'performance.viewAll'
  | 'performance.review'
  | 'access.manage';

export interface PermissionMeta {
  key: PermissionKey;
  module: 'Employees' | 'Attendance' | 'Payroll' | 'Performance' | 'Access Control';
  label: string;
  description: string;
}

export interface RoleDefinition {
  id: RoleId;
  name: string;
  shortLabel: string;
  description: string;
  demoUserId: string;
  scopedDepartment?: Department;
}

export interface EmployeeGoal {
  id: string;
  title: string;
  progress: number;
  dueDate: string;
  status: 'On Track' | 'At Risk' | 'Completed';
}

export interface PerformanceReview {
  id: string;
  employeeId: string;
  reviewerId: string;
  quarter: string;
  date: string;
  productivity: number;
  collaboration: number;
  quality: number;
  leadership: number;
  overall: number;
  summary: string;
  strengths: string;
  focusArea: string;
}

export interface Employee {
  id: string;
  employeeCode: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  title: string;
  department: Department;
  roleId: RoleId;
  managerId: string | null;
  employmentType: EmploymentType;
  status: EmploymentStatus;
  location: string;
  workMode: WorkMode;
  startDate: string;
  avatarUrl?: string;
  emergencyContact: {
    name: string;
    relation: string;
    phone: string;
  };
  skills: string[];
  // Compensation (RBAC-sensitive)
  annualSalary: number;
  bonusTargetPct: number;
  payFrequency: 'Monthly' | 'Bi-weekly';
  bankName: string;
  bankLast4: string;
  taxRatePct: number;
  benefitsMonthly: number;
  // Balances & Summary
  ptoBalanceDays: number;
  ptoTotalDays: number;
  performanceScore: number;
  attendanceRate: number;
  goals: EmployeeGoal[];
}

export interface AttendanceRecord {
  id: string;
  employeeId: string;
  date: string; // YYYY-MM-DD
  status: AttendanceStatus;
  workMode: WorkMode;
  clockIn: string | null; // ISO timestamp or HH:MM
  clockOut: string | null; // ISO timestamp or HH:MM
  breakStart: string | null; // ISO timestamp
  breakMinutes: number;
  totalMinutes: number;
  notes?: string;
}

export interface LeaveRequest {
  id: string;
  employeeId: string;
  type: LeaveType;
  startDate: string;
  endDate: string;
  days: number;
  reason: string;
  status: LeaveStatus;
  submittedAt: string;
  reviewedBy?: string;
}

export interface PayrollLineItem {
  employeeId: string;
  baseMonthly: number;
  overtimePay: number;
  bonus: number;
  taxDeduction: number;
  benefitsDeduction: number;
  otherDeduction: number;
  netPay: number;
  notes?: string;
}

export interface PayrollCycle {
  id: string;
  monthKey: string; // e.g. '2026-12'
  label: string; // e.g. 'December 2026'
  payDate: string;
  status: PayrollStatus;
  approvedBy?: string;
  approvedAt?: string;
  items: PayrollLineItem[];
}

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  actorId: string;
  actorName: string;
  actorRole: RoleId;
  action: string;
  module: 'Employees' | 'Attendance' | 'Payroll' | 'Performance' | 'Access Control';
  detail: string;
}

export interface OfficeState {
  version: number;
  activeRole: RoleId;
  activeUserId: string;
  employees: Employee[];
  attendance: AttendanceRecord[];
  leaveRequests: LeaveRequest[];
  payrollCycles: PayrollCycle[];
  reviews: PerformanceReview[];
  permissions: Record<RoleId, PermissionKey[]>;
  auditLog: AuditLogEntry[];
}
