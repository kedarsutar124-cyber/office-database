import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  AttendanceRecord,
  AttendanceStatus,
  AuditLogEntry,
  Employee,
  EmployeeGoal,
  LeaveRequest,
  LeaveStatus,
  LeaveType,
  OfficeState,
  PayrollCycle,
  PayrollLineItem,
  PerformanceReview,
  PermissionKey,
  RoleDefinition,
  RoleId,
  WorkMode,
} from '../types/office';
import { createInitialOfficeState, getTodayKey, ROLE_DEFINITIONS } from '../data/seedData';

const STORAGE_KEY = 'cadence_office_state_v1';
const CHANNEL_NAME = 'cadence_office_realtime';

interface ToastMessage {
  id: string;
  text: string;
  tone: 'neutral' | 'success' | 'warning';
}

interface OfficeContextValue {
  state: OfficeState;
  activeUser: Employee;
  activeRoleDef: RoleDefinition;
  toast: ToastMessage | null;
  dismissToast: () => void;
  notify: (text: string, tone?: ToastMessage['tone']) => void;
  can: (permission: PermissionKey) => boolean;
  canViewEmployeeSensitive: (employeeId: string) => boolean;
  canReviewEmployee: (employee: Employee) => boolean;
  switchRole: (roleId: RoleId) => void;
  toggleRolePermission: (roleId: RoleId, permission: PermissionKey) => void;
  resetDemoData: () => void;
  // Employees
  addEmployee: (input: Omit<Employee, 'id' | 'employeeCode' | 'goals' | 'performanceScore' | 'attendanceRate'>) => void;
  updateEmployee: (id: string, patch: Partial<Employee>) => void;
  offboardEmployee: (id: string) => void;
  // Attendance
  clockIn: (workMode: WorkMode) => void;
  clockOut: () => void;
  toggleBreak: () => void;
  overrideAttendance: (
    employeeId: string,
    date: string,
    status: AttendanceStatus,
    workMode: WorkMode,
    notes?: string
  ) => void;
  // Leave
  submitLeaveRequest: (input: { type: LeaveType; startDate: string; endDate: string; days: number; reason: string }) => void;
  decideLeaveRequest: (id: string, decision: Exclude<LeaveStatus, 'Pending'>) => void;
  // Payroll
  updatePayrollItem: (
    cycleId: string,
    employeeId: string,
    patch: Partial<Pick<PayrollLineItem, 'overtimePay' | 'bonus' | 'otherDeduction' | 'notes'>>
  ) => void;
  updatePayrollCycleStatus: (cycleId: string, status: PayrollCycle['status']) => void;
  // Performance
  submitReview: (input: Omit<PerformanceReview, 'id' | 'overall' | 'date' | 'reviewerId'>) => void;
  updateGoalProgress: (employeeId: string, goalId: string, progress: number) => void;
  addEmployeeGoal: (employeeId: string, title: string, dueDate: string) => void;
}

const OfficeContext = createContext<OfficeContextValue | null>(null);

function loadState(): OfficeState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialOfficeState();
    const parsed = JSON.parse(raw) as OfficeState;
    if (!parsed || !Array.isArray(parsed.employees) || parsed.employees.length === 0) {
      return createInitialOfficeState();
    }
    return parsed;
  } catch {
    return createInitialOfficeState();
  }
}

export function OfficeProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<OfficeState>(loadState);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const channelRef = useRef<BroadcastChannel | null>(null);

  const notify = useCallback((text: string, tone: ToastMessage['tone'] = 'success') => {
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    setToast({ id: String(Date.now()), text, tone });
    toastTimerRef.current = window.setTimeout(() => setToast(null), 3400);
  }, []);

  const dismissToast = useCallback(() => {
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    setToast(null);
  }, []);

  const persist = useCallback((next: OfficeState, broadcast = true) => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore quota errors gracefully
    }
    if (broadcast && channelRef.current) {
      try {
        channelRef.current.postMessage({ type: 'SYNC', payload: next });
      } catch {
        // Ignore channel failures
      }
    }
  }, []);

  const commit = useCallback(
    (updater: (prev: OfficeState) => OfficeState) => {
      setState((prev) => {
        const next = updater(prev);
        persist(next, true);
        return next;
      });
    },
    [persist]
  );

  useEffect(() => {
    if (typeof BroadcastChannel !== 'undefined') {
      const channel = new BroadcastChannel(CHANNEL_NAME);
      channelRef.current = channel;
      channel.onmessage = (event) => {
        if (event.data?.type === 'SYNC' && event.data?.payload) {
          setState(event.data.payload as OfficeState);
        }
      };
      return () => {
        channel.close();
        channelRef.current = null;
      };
    }
    const handleStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY && e.newValue) {
        try {
          setState(JSON.parse(e.newValue) as OfficeState);
        } catch {
          // ignore
        }
      }
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, []);

  const activeRoleDef = useMemo(
    () => ROLE_DEFINITIONS.find((r) => r.id === state.activeRole) ?? ROLE_DEFINITIONS[0],
    [state.activeRole]
  );

  const activeUser = useMemo(
    () => state.employees.find((e) => e.id === state.activeUserId) ?? state.employees[0],
    [state.employees, state.activeUserId]
  );

  const appendAudit = useCallback(
    (
      prev: OfficeState,
      module: AuditLogEntry['module'],
      action: string,
      detail: string
    ): AuditLogEntry[] => {
      const actor = prev.employees.find((e) => e.id === prev.activeUserId) ?? prev.employees[0];
      const entry: AuditLogEntry = {
        id: `aud-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        timestamp: new Date().toISOString(),
        actorId: actor.id,
        actorName: `${actor.firstName} ${actor.lastName}`,
        actorRole: prev.activeRole,
        action,
        module,
        detail,
      };
      return [entry, ...prev.auditLog].slice(0, 60);
    },
    []
  );

  const can = useCallback(
    (permission: PermissionKey) => {
      return state.permissions[state.activeRole]?.includes(permission) ?? false;
    },
    [state.permissions, state.activeRole]
  );

  const canViewEmployeeSensitive = useCallback(
    (employeeId: string) => {
      if (employeeId === activeUser.id) return true;
      return can('employees.viewSensitive');
    },
    [activeUser.id, can]
  );

  const canReviewEmployee = useCallback(
    (employee: Employee) => {
      if (!can('performance.review')) return false;
      if (state.activeRole === 'admin' || state.activeRole === 'hr') return true;
      if (state.activeRole === 'manager') {
        const scoped = activeRoleDef.scopedDepartment;
        return !scoped || employee.department === scoped;
      }
      return false;
    },
    [can, state.activeRole, activeRoleDef.scopedDepartment]
  );

  const switchRole = useCallback(
    (roleId: RoleId) => {
      const target = ROLE_DEFINITIONS.find((r) => r.id === roleId);
      if (!target) return;
      commit((prev) => {
        const userExists = prev.employees.some((e) => e.id === target.demoUserId);
        return {
          ...prev,
          activeRole: roleId,
          activeUserId: userExists ? target.demoUserId : prev.employees[0].id,
        };
      });
      notify(`Switched view to ${target.name}`, 'neutral');
    },
    [commit, notify]
  );

  const toggleRolePermission = useCallback(
    (roleId: RoleId, permission: PermissionKey) => {
      if (!can('access.manage')) {
        notify('Only authorized admins can edit role permissions.', 'warning');
        return;
      }
      if (roleId === 'admin' && permission === 'access.manage') {
        notify('Super Admin must retain access management control.', 'warning');
        return;
      }
      commit((prev) => {
        const current = prev.permissions[roleId] ?? [];
        const has = current.includes(permission);
        const updated = has ? current.filter((p) => p !== permission) : [...current, permission];
        return {
          ...prev,
          permissions: {
            ...prev.permissions,
            [roleId]: updated,
          },
          auditLog: appendAudit(
            prev,
            'Access Control',
            has ? 'Permission Revoked' : 'Permission Granted',
            `${has ? 'Removed' : 'Granted'} "${permission}" on ${roleId.toUpperCase()} role.`
          ),
        };
      });
      notify('Role permissions updated.');
    },
    [can, commit, appendAudit, notify]
  );

  const resetDemoData = useCallback(() => {
    const fresh = createInitialOfficeState();
    setState(fresh);
    persist(fresh, true);
    notify('Workspace reset to default sample dataset.', 'neutral');
  }, [persist, notify]);

  const addEmployee = useCallback(
    (input: Omit<Employee, 'id' | 'employeeCode' | 'goals' | 'performanceScore' | 'attendanceRate'>) => {
      if (!can('employees.create')) {
        notify('You do not have permission to onboard employees.', 'warning');
        return;
      }
      commit((prev) => {
        const nextNum = 101 + prev.employees.length;
        const newEmp: Employee = {
          ...input,
          id: `emp-${Date.now()}`,
          employeeCode: `CAD-${nextNum}`,
          performanceScore: 4.0,
          attendanceRate: 100,
          goals: [],
        };
        const baseMonthly = Math.round(newEmp.annualSalary / 12);
        const taxDeduction = Math.round(baseMonthly * (newEmp.taxRatePct / 100));
        const newPayrollItem: PayrollLineItem = {
          employeeId: newEmp.id,
          baseMonthly,
          overtimePay: 0,
          bonus: 0,
          taxDeduction,
          benefitsDeduction: newEmp.benefitsMonthly,
          otherDeduction: 0,
          netPay: baseMonthly - taxDeduction - newEmp.benefitsMonthly,
        };
        const updatedCycles = prev.payrollCycles.map((c) =>
          c.status === 'Draft' ? { ...c, items: [...c.items, newPayrollItem] } : c
        );
        const today = getTodayKey();
        const newAtt: AttendanceRecord = {
          id: `att-${Date.now()}`,
          employeeId: newEmp.id,
          date: today,
          status: newEmp.workMode === 'Remote' ? 'Remote' : 'Present',
          workMode: newEmp.workMode,
          clockIn: new Date().toISOString(),
          clockOut: null,
          breakStart: null,
          breakMinutes: 0,
          totalMinutes: 0,
          notes: 'Day one onboarding check-in',
        };
        return {
          ...prev,
          employees: [newEmp, ...prev.employees],
          payrollCycles: updatedCycles,
          attendance: [newAtt, ...prev.attendance],
          auditLog: appendAudit(
            prev,
            'Employees',
            'Employee Onboarded',
            `Added ${newEmp.firstName} ${newEmp.lastName} (${newEmp.title}, ${newEmp.department}).`
          ),
        };
      });
      notify(`${input.firstName} ${input.lastName} added to the directory.`);
    },
    [can, commit, appendAudit, notify]
  );

  const updateEmployee = useCallback(
    (id: string, patch: Partial<Employee>) => {
      const isSelf = id === activeUser.id;
      if (!can('employees.edit') && !isSelf) {
        notify('You do not have permission to edit this profile.', 'warning');
        return;
      }
      commit((prev) => {
        const target = prev.employees.find((e) => e.id === id);
        if (!target) return prev;
        const safePatch: Partial<Employee> = can('employees.edit')
          ? patch
          : {
              phone: patch.phone,
              location: patch.location,
              emergencyContact: patch.emergencyContact,
            };
        const updatedEmployees = prev.employees.map((e) => (e.id === id ? { ...e, ...safePatch } : e));
        return {
          ...prev,
          employees: updatedEmployees,
          auditLog: appendAudit(
            prev,
            'Employees',
            'Employee Updated',
            `Updated record for ${target.firstName} ${target.lastName}.`
          ),
        };
      });
      notify('Employee record saved.');
    },
    [activeUser.id, can, commit, appendAudit, notify]
  );

  const offboardEmployee = useCallback(
    (id: string) => {
      if (!can('employees.offboard')) {
        notify('You do not have permission to offboard employees.', 'warning');
        return;
      }
      commit((prev) => {
        const target = prev.employees.find((e) => e.id === id);
        if (!target) return prev;
        return {
          ...prev,
          employees: prev.employees.map((e) => (e.id === id ? { ...e, status: 'Offboarded' } : e)),
          auditLog: appendAudit(
            prev,
            'Employees',
            'Employee Offboarded',
            `Offboarded ${target.firstName} ${target.lastName} (${target.employeeCode}).`
          ),
        };
      });
      notify('Employee marked as offboarded.', 'neutral');
    },
    [can, commit, appendAudit, notify]
  );

  const clockIn = useCallback(
    (workMode: WorkMode) => {
      const today = getTodayKey();
      const now = new Date();
      const isLate = now.getHours() > 9 || (now.getHours() === 9 && now.getMinutes() > 30);
      commit((prev) => {
        const existingIdx = prev.attendance.findIndex(
          (a) => a.employeeId === prev.activeUserId && a.date === today
        );
        const actor = prev.employees.find((e) => e.id === prev.activeUserId) ?? prev.employees[0];
        const status: AttendanceStatus = workMode === 'Remote' ? 'Remote' : isLate ? 'Late' : 'Present';
        let updated: AttendanceRecord[];
        if (existingIdx >= 0) {
          updated = prev.attendance.map((rec, idx) =>
            idx === existingIdx
              ? {
                  ...rec,
                  status,
                  workMode,
                  clockIn: now.toISOString(),
                  clockOut: null,
                  breakStart: null,
                }
              : rec
          );
        } else {
          updated = [
            {
              id: `att-${Date.now()}`,
              employeeId: prev.activeUserId,
              date: today,
              status,
              workMode,
              clockIn: now.toISOString(),
              clockOut: null,
              breakStart: null,
              breakMinutes: 0,
              totalMinutes: 0,
            },
            ...prev.attendance,
          ];
        }
        return {
          ...prev,
          attendance: updated,
          auditLog: appendAudit(
            prev,
            'Attendance',
            'Clock In',
            `${actor.firstName} ${actor.lastName} clocked in (${workMode}).`
          ),
        };
      });
      notify(`Clocked in for ${workMode} shift.`);
    },
    [commit, appendAudit, notify]
  );

  const clockOut = useCallback(() => {
    const today = getTodayKey();
    const now = new Date();
    commit((prev) => {
      const actor = prev.employees.find((e) => e.id === prev.activeUserId) ?? prev.employees[0];
      const updated = prev.attendance.map((rec) => {
        if (rec.employeeId !== prev.activeUserId || rec.date !== today) return rec;
        let extraBreak = 0;
        if (rec.breakStart) {
          extraBreak = Math.max(0, Math.round((now.getTime() - new Date(rec.breakStart).getTime()) / 60000));
        }
        const totalBreak = rec.breakMinutes + extraBreak;
        const startMs = rec.clockIn ? new Date(rec.clockIn).getTime() : now.getTime();
        const worked = Number.isNaN(startMs)
          ? rec.totalMinutes
          : Math.max(rec.totalMinutes, Math.round((now.getTime() - startMs) / 60000) - totalBreak);
        return {
          ...rec,
          status: 'Clocked Out' as AttendanceStatus,
          clockOut: now.toISOString(),
          breakStart: null,
          breakMinutes: totalBreak,
          totalMinutes: Math.max(0, worked),
        };
      });
      return {
        ...prev,
        attendance: updated,
        auditLog: appendAudit(
          prev,
          'Attendance',
          'Clock Out',
          `${actor.firstName} ${actor.lastName} ended today's shift.`
        ),
      };
    });
    notify('Clocked out successfully.');
  }, [commit, appendAudit, notify]);

  const toggleBreak = useCallback(() => {
    const today = getTodayKey();
    const now = new Date();
    let startingBreak = false;
    commit((prev) => {
      const updated = prev.attendance.map((rec) => {
        if (rec.employeeId !== prev.activeUserId || rec.date !== today) return rec;
        if (rec.breakStart) {
          const added = Math.max(1, Math.round((now.getTime() - new Date(rec.breakStart).getTime()) / 60000));
          return {
            ...rec,
            status: (rec.workMode === 'Remote' ? 'Remote' : 'Present') as AttendanceStatus,
            breakStart: null,
            breakMinutes: rec.breakMinutes + added,
          };
        }
        startingBreak = true;
        return {
          ...rec,
          status: 'On Break' as AttendanceStatus,
          breakStart: now.toISOString(),
        };
      });
      return {
        ...prev,
        attendance: updated,
      };
    });
    notify(startingBreak ? 'Break started.' : 'Break ended — back on duty.', 'neutral');
  }, [commit, notify]);

  const overrideAttendance = useCallback(
    (employeeId: string, date: string, status: AttendanceStatus, workMode: WorkMode, notes?: string) => {
      if (!can('attendance.override')) {
        notify('You do not have permission to override attendance logs.', 'warning');
        return;
      }
      commit((prev) => {
        const emp = prev.employees.find((e) => e.id === employeeId);
        const existingIdx = prev.attendance.findIndex((a) => a.employeeId === employeeId && a.date === date);
        let updated: AttendanceRecord[];
        if (existingIdx >= 0) {
          updated = prev.attendance.map((rec, idx) =>
            idx === existingIdx
              ? {
                  ...rec,
                  status,
                  workMode,
                  notes: notes ?? rec.notes,
                }
              : rec
          );
        } else {
          updated = [
            {
              id: `att-${Date.now()}`,
              employeeId,
              date,
              status,
              workMode,
              clockIn: status === 'Absent' || status === 'On Leave' ? null : new Date().toISOString(),
              clockOut: null,
              breakStart: null,
              breakMinutes: 0,
              totalMinutes: status === 'Absent' || status === 'On Leave' ? 0 : 240,
              notes,
            },
            ...prev.attendance,
          ];
        }
        return {
          ...prev,
          attendance: updated,
          auditLog: appendAudit(
            prev,
            'Attendance',
            'Status Override',
            `Set ${emp ? `${emp.firstName} ${emp.lastName}` : employeeId} to ${status} for ${date}.`
          ),
        };
      });
      notify('Attendance status updated.');
    },
    [can, commit, appendAudit, notify]
  );

  const submitLeaveRequest = useCallback(
    (input: { type: LeaveType; startDate: string; endDate: string; days: number; reason: string }) => {
      commit((prev) => {
        const actor = prev.employees.find((e) => e.id === prev.activeUserId) ?? prev.employees[0];
        const req: LeaveRequest = {
          id: `lv-${Date.now()}`,
          employeeId: prev.activeUserId,
          ...input,
          status: 'Pending',
          submittedAt: new Date().toISOString(),
        };
        return {
          ...prev,
          leaveRequests: [req, ...prev.leaveRequests],
          auditLog: appendAudit(
            prev,
            'Attendance',
            'Leave Requested',
            `${actor.firstName} ${actor.lastName} requested ${input.days} day(s) of ${input.type} leave.`
          ),
        };
      });
      notify('Leave request submitted for review.');
    },
    [commit, appendAudit, notify]
  );

  const decideLeaveRequest = useCallback(
    (id: string, decision: Exclude<LeaveStatus, 'Pending'>) => {
      if (!can('attendance.approveLeave')) {
        notify('You do not have permission to approve leave requests.', 'warning');
        return;
      }
      commit((prev) => {
        const req = prev.leaveRequests.find((r) => r.id === id);
        if (!req) return prev;
        const emp = prev.employees.find((e) => e.id === req.employeeId);
        const actor = prev.employees.find((e) => e.id === prev.activeUserId) ?? prev.employees[0];
        const updatedReqs = prev.leaveRequests.map((r) =>
          r.id === id ? { ...r, status: decision, reviewedBy: `${actor.firstName} ${actor.lastName}` } : r
        );
        const updatedEmps =
          decision === 'Approved' && req.type === 'Annual'
            ? prev.employees.map((e) =>
                e.id === req.employeeId
                  ? { ...e, ptoBalanceDays: Math.max(0, e.ptoBalanceDays - req.days) }
                  : e
              )
            : prev.employees;
        return {
          ...prev,
          leaveRequests: updatedReqs,
          employees: updatedEmps,
          auditLog: appendAudit(
            prev,
            'Attendance',
            `Leave ${decision}`,
            `${decision} ${req.type} leave for ${emp ? `${emp.firstName} ${emp.lastName}` : req.employeeId}.`
          ),
        };
      });
      notify(`Leave request ${decision.toLowerCase()}.`, decision === 'Approved' ? 'success' : 'neutral');
    },
    [can, commit, appendAudit, notify]
  );

  const updatePayrollItem = useCallback(
    (
      cycleId: string,
      employeeId: string,
      patch: Partial<Pick<PayrollLineItem, 'overtimePay' | 'bonus' | 'otherDeduction' | 'notes'>>
    ) => {
      if (!can('payroll.edit')) {
        notify('You do not have permission to edit payroll adjustments.', 'warning');
        return;
      }
      commit((prev) => {
        const emp = prev.employees.find((e) => e.id === employeeId);
        const cycles = prev.payrollCycles.map((cycle) => {
          if (cycle.id !== cycleId || cycle.status === 'Disbursed') return cycle;
          return {
            ...cycle,
            items: cycle.items.map((item) => {
              if (item.employeeId !== employeeId) return item;
              const overtimePay = patch.overtimePay ?? item.overtimePay;
              const bonus = patch.bonus ?? item.bonus;
              const otherDeduction = patch.otherDeduction ?? item.otherDeduction;
              const gross = item.baseMonthly + overtimePay + bonus;
              const taxRate = emp ? emp.taxRatePct : 24;
              const taxDeduction = Math.round(gross * (taxRate / 100));
              const netPay = gross - taxDeduction - item.benefitsDeduction - otherDeduction;
              return {
                ...item,
                overtimePay,
                bonus,
                otherDeduction,
                taxDeduction,
                netPay,
                notes: patch.notes ?? item.notes,
              };
            }),
          };
        });
        return { ...prev, payrollCycles: cycles };
      });
    },
    [can, commit, notify]
  );

  const updatePayrollCycleStatus = useCallback(
    (cycleId: string, status: PayrollCycle['status']) => {
      if (!can('payroll.disburse')) {
        notify('You do not have permission to approve or disburse payroll.', 'warning');
        return;
      }
      commit((prev) => {
        const actor = prev.employees.find((e) => e.id === prev.activeUserId) ?? prev.employees[0];
        const target = prev.payrollCycles.find((c) => c.id === cycleId);
        if (!target) return prev;
        return {
          ...prev,
          payrollCycles: prev.payrollCycles.map((c) =>
            c.id === cycleId
              ? {
                  ...c,
                  status,
                  approvedBy: status === 'Disbursed' ? `${actor.firstName} ${actor.lastName}` : c.approvedBy,
                  approvedAt: status === 'Disbursed' ? new Date().toISOString() : c.approvedAt,
                }
              : c
          ),
          auditLog: appendAudit(
            prev,
            'Payroll',
            status === 'Disbursed' ? 'Payroll Disbursed' : 'Payroll Status Updated',
            `${target.label} cycle transitioned to ${status}.`
          ),
        };
      });
      notify(
        status === 'Disbursed' ? 'Payroll approved and payslips released.' : `Payroll moved to ${status}.`
      );
    },
    [can, commit, appendAudit, notify]
  );

  const submitReview = useCallback(
    (input: Omit<PerformanceReview, 'id' | 'overall' | 'date' | 'reviewerId'>) => {
      if (!can('performance.review')) {
        notify('You do not have permission to submit performance reviews.', 'warning');
        return;
      }
      commit((prev) => {
        const overall = Number(
          ((input.productivity + input.collaboration + input.quality + input.leadership) / 4).toFixed(1)
        );
        const newReview: PerformanceReview = {
          ...input,
          id: `rev-${Date.now()}`,
          reviewerId: prev.activeUserId,
          date: getTodayKey(),
          overall,
        };
        const target = prev.employees.find((e) => e.id === input.employeeId);
        return {
          ...prev,
          reviews: [newReview, ...prev.reviews],
          employees: prev.employees.map((e) =>
            e.id === input.employeeId ? { ...e, performanceScore: overall } : e
          ),
          auditLog: appendAudit(
            prev,
            'Performance',
            'Review Submitted',
            `Submitted ${input.quarter} review for ${target ? `${target.firstName} ${target.lastName}` : input.employeeId} (${overall}/5.0).`
          ),
        };
      });
      notify('Performance review recorded.');
    },
    [can, commit, appendAudit, notify]
  );

  const updateGoalProgress = useCallback(
    (employeeId: string, goalId: string, progress: number) => {
      const clamped = Math.max(0, Math.min(100, progress));
      commit((prev) => ({
        ...prev,
        employees: prev.employees.map((e) => {
          if (e.id !== employeeId) return e;
          return {
            ...e,
            goals: e.goals.map((g) => {
              if (g.id !== goalId) return g;
              const status: EmployeeGoal['status'] =
                clamped === 100 ? 'Completed' : clamped < 65 ? 'At Risk' : 'On Track';
              return { ...g, progress: clamped, status };
            }),
          };
        }),
      }));
    },
    [commit]
  );

  const addEmployeeGoal = useCallback(
    (employeeId: string, title: string, dueDate: string) => {
      commit((prev) => ({
        ...prev,
        employees: prev.employees.map((e) =>
          e.id === employeeId
            ? {
                ...e,
                goals: [
                  ...e.goals,
                  {
                    id: `g-${Date.now()}`,
                    title,
                    progress: 0,
                    dueDate,
                    status: 'On Track',
                  },
                ],
              }
            : e
        ),
      }));
      notify('Goal added.');
    },
    [commit, notify]
  );

  const value = useMemo<OfficeContextValue>(
    () => ({
      state,
      activeUser,
      activeRoleDef,
      toast,
      dismissToast,
      notify,
      can,
      canViewEmployeeSensitive,
      canReviewEmployee,
      switchRole,
      toggleRolePermission,
      resetDemoData,
      addEmployee,
      updateEmployee,
      offboardEmployee,
      clockIn,
      clockOut,
      toggleBreak,
      overrideAttendance,
      submitLeaveRequest,
      decideLeaveRequest,
      updatePayrollItem,
      updatePayrollCycleStatus,
      submitReview,
      updateGoalProgress,
      addEmployeeGoal,
    }),
    [
      state,
      activeUser,
      activeRoleDef,
      toast,
      dismissToast,
      notify,
      can,
      canViewEmployeeSensitive,
      canReviewEmployee,
      switchRole,
      toggleRolePermission,
      resetDemoData,
      addEmployee,
      updateEmployee,
      offboardEmployee,
      clockIn,
      clockOut,
      toggleBreak,
      overrideAttendance,
      submitLeaveRequest,
      decideLeaveRequest,
      updatePayrollItem,
      updatePayrollCycleStatus,
      submitReview,
      updateGoalProgress,
      addEmployeeGoal,
    ]
  );

  return <OfficeContext.Provider value={value}>{children}</OfficeContext.Provider>;
}

export function useOffice() {
  const ctx = useContext(OfficeContext);
  if (!ctx) throw new Error('useOffice must be used within OfficeProvider');
  return ctx;
}
