import React, { useEffect, useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import { Play, Square, Coffee, Check, X, CalendarPlus, Edit3 } from 'lucide-react';
import { AttendanceStatus, LeaveType, WorkMode } from '../types/office';
import {
  WEEKLY_ATTENDANCE_SERIES,
  formatMinutesToHm,
  formatTimeDisplay,
  getTodayKey,
} from '../data/seedData';
import { useOffice } from '../context/OfficeContext';
import { Avatar } from './Avatar';

const STATUS_COLOR: Record<AttendanceStatus, string> = {
  Present: 'text-emerald-700',
  Remote: 'text-blue-700',
  Late: 'text-amber-700',
  'On Break': 'text-amber-700',
  'On Leave': 'text-slate-500',
  Absent: 'text-red-700',
  'Clocked Out': 'text-slate-600',
};

export const AttendanceView: React.FC = () => {
  const {
    state,
    activeUser,
    can,
    clockIn,
    clockOut,
    toggleBreak,
    overrideAttendance,
    submitLeaveRequest,
    decideLeaveRequest,
  } = useOffice();

  const [now, setNow] = useState(() => new Date());
  const [selectedMode, setSelectedMode] = useState<WorkMode>(activeUser.workMode);
  const [statusFilter, setStatusFilter] = useState<'All' | AttendanceStatus>('All');
  const [leaveModalOpen, setLeaveModalOpen] = useState(false);
  const [overrideTarget, setOverrideTarget] = useState<{ employeeId: string; name: string; status: AttendanceStatus; workMode: WorkMode; notes: string } | null>(null);

  const [leaveForm, setLeaveForm] = useState({
    type: 'Annual' as LeaveType,
    startDate: '2027-01-18',
    endDate: '2027-01-19',
    reason: '',
  });

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const todayKey = getTodayKey();
  const activeEmployees = useMemo(
    () => state.employees.filter((e) => e.status !== 'Offboarded'),
    [state.employees]
  );

  const todayRecords = useMemo(
    () => state.attendance.filter((a) => a.date === todayKey),
    [state.attendance, todayKey]
  );

  const myTodayRecord = useMemo(
    () => todayRecords.find((a) => a.employeeId === activeUser.id),
    [todayRecords, activeUser.id]
  );

  const isClockedIn = Boolean(myTodayRecord?.clockIn && !myTodayRecord?.clockOut);
  const isOnBreak = Boolean(myTodayRecord?.breakStart);

  const liveElapsedSec = useMemo(() => {
    if (!myTodayRecord?.clockIn) return 0;
    const startMs = new Date(myTodayRecord.clockIn).getTime();
    if (Number.isNaN(startMs)) return myTodayRecord.totalMinutes * 60;
    const endMs = myTodayRecord.clockOut ? new Date(myTodayRecord.clockOut).getTime() : now.getTime();
    const currentBreakSec = myTodayRecord.breakStart
      ? Math.max(0, Math.floor((now.getTime() - new Date(myTodayRecord.breakStart).getTime()) / 1000))
      : 0;
    return Math.max(0, Math.floor((endMs - startMs) / 1000) - myTodayRecord.breakMinutes * 60 - currentBreakSec);
  }, [myTodayRecord, now]);

  const formatTimer = (secs: number) => {
    const h = Math.floor(secs / 3600);
    const m = Math.floor((secs % 3600) / 60);
    const s = secs % 60;
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const counts = useMemo(() => {
    const summary = { present: 0, remote: 0, late: 0, onBreak: 0, onLeave: 0, absent: 0 };
    activeEmployees.forEach((emp) => {
      const rec = todayRecords.find((r) => r.employeeId === emp.id);
      if (!rec || rec.status === 'Absent') summary.absent += 1;
      else if (rec.status === 'Present') summary.present += 1;
      else if (rec.status === 'Remote') summary.remote += 1;
      else if (rec.status === 'Late') summary.late += 1;
      else if (rec.status === 'On Break') summary.onBreak += 1;
      else if (rec.status === 'On Leave') summary.onLeave += 1;
    });
    return summary;
  }, [activeEmployees, todayRecords]);

  const roster = useMemo(() => {
    const visibleEmployees = can('attendance.viewAll')
      ? activeEmployees
      : activeEmployees.filter((e) => e.id === activeUser.id);
    return visibleEmployees
      .map((emp) => ({
        emp,
        rec: todayRecords.find((r) => r.employeeId === emp.id),
      }))
      .filter(({ rec }) => {
        if (statusFilter === 'All') return true;
        return (rec?.status ?? 'Absent') === statusFilter;
      });
  }, [activeEmployees, todayRecords, statusFilter, can, activeUser.id]);

  const visibleLeaves = useMemo(() => {
    if (can('attendance.approveLeave') || can('attendance.viewAll')) return state.leaveRequests;
    return state.leaveRequests.filter((r) => r.employeeId === activeUser.id);
  }, [state.leaveRequests, can, activeUser.id]);

  const handleSubmitLeave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!leaveForm.reason.trim()) return;
    const start = new Date(leaveForm.startDate);
    const end = new Date(leaveForm.endDate);
    const diff = Math.max(1, Math.round((end.getTime() - start.getTime()) / 86400000) + 1);
    submitLeaveRequest({
      type: leaveForm.type,
      startDate: leaveForm.startDate,
      endDate: leaveForm.endDate,
      days: diff,
      reason: leaveForm.reason.trim(),
    });
    setLeaveForm({ type: 'Annual', startDate: '2027-01-18', endDate: '2027-01-19', reason: '' });
    setLeaveModalOpen(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
            Attendance Tracking
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Real-time check-ins synced live across browser tabs · {todayKey}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setLeaveModalOpen(true)}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors min-h-[40px] whitespace-nowrap self-start sm:self-auto"
        >
          <CalendarPlus className="w-4 h-4" />
          <span>Request Leave</span>
        </button>
      </div>

      {/* Live Time Clock Card */}
      <section className="bg-white border border-slate-200 rounded-xl p-5 lg:p-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="flex flex-col sm:flex-row sm:items-center gap-5 sm:gap-8">
            <div>
              <div className="text-xs font-medium text-slate-500">Current office time</div>
              <div className="font-mono tabular-nums text-2xl sm:text-3xl font-semibold text-slate-900 mt-0.5">
                {now.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
              </div>
              <div className="text-xs text-slate-500 mt-1">
                {now.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}
              </div>
            </div>

            <div className="hidden sm:block w-px h-12 bg-slate-200" />

            <div>
              <div className="text-xs font-medium text-slate-500">
                Your session ({activeUser.firstName} {activeUser.lastName})
              </div>
              <div className="font-mono tabular-nums text-2xl sm:text-3xl font-semibold text-blue-700 mt-0.5">
                {formatTimer(liveElapsedSec)}
              </div>
              <div className="text-xs text-slate-500 mt-1 flex flex-wrap items-center gap-2">
                <span className={`font-medium ${STATUS_COLOR[myTodayRecord?.status ?? 'Absent']}`}>
                  {myTodayRecord?.status ?? 'Not clocked in'}
                </span>
                <span aria-hidden="true">·</span>
                <span>In {formatTimeDisplay(myTodayRecord?.clockIn ?? null)}</span>
                <span aria-hidden="true">·</span>
                <span>Break {formatMinutesToHm(myTodayRecord?.breakMinutes ?? 0)}</span>
              </div>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 shrink-0">
            {!isClockedIn ? (
              <>
                <div className="inline-flex p-1 bg-slate-100 rounded-lg">
                  {(['Office', 'Remote'] as WorkMode[]).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => setSelectedMode(mode)}
                      className={`flex-1 sm:flex-initial px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors min-h-[36px] whitespace-nowrap ${
                        selectedMode === mode
                          ? 'bg-white text-slate-900 shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {mode}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => clockIn(selectedMode)}
                  className="inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-blue-700 hover:bg-blue-800 text-white text-sm font-medium rounded-lg transition-colors min-h-[44px] whitespace-nowrap"
                >
                  <Play className="w-4 h-4" />
                  <span>Clock In</span>
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={toggleBreak}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-800 text-sm font-medium rounded-lg transition-colors min-h-[44px] whitespace-nowrap"
                >
                  <Coffee className="w-4 h-4" />
                  <span>{isOnBreak ? 'Resume Work' : 'Start Break'}</span>
                </button>
                <button
                  type="button"
                  onClick={clockOut}
                  className="inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-slate-900 hover:bg-slate-800 text-white text-sm font-medium rounded-lg transition-colors min-h-[44px] whitespace-nowrap"
                >
                  <Square className="w-4 h-4" />
                  <span>Clock Out</span>
                </button>
              </>
            )}
          </div>
        </div>
      </section>

      {/* Summary Strip */}
      {can('attendance.viewAll') && (
        <section className="grid grid-cols-3 lg:grid-cols-6 bg-white border border-slate-200 rounded-xl divide-y lg:divide-y-0 lg:divide-x divide-slate-200 overflow-hidden">
          {[
            { label: 'In Office', value: counts.present, tone: 'text-emerald-700' },
            { label: 'Remote', value: counts.remote, tone: 'text-blue-700' },
            { label: 'Late', value: counts.late, tone: 'text-amber-700' },
            { label: 'On Break', value: counts.onBreak, tone: 'text-amber-700' },
            { label: 'On Leave', value: counts.onLeave, tone: 'text-slate-600' },
            { label: 'Absent', value: counts.absent, tone: 'text-red-700' },
          ].map((stat, idx) => (
            <div key={stat.label} className={`p-4 ${idx % 3 !== 0 ? 'border-l border-slate-200 lg:border-l-0' : ''}`}>
              <div className="text-xs text-slate-500">{stat.label}</div>
              <div className={`font-mono tabular-nums text-2xl font-semibold mt-1 ${stat.tone}`}>
                {stat.value}
              </div>
            </div>
          ))}
        </section>
      )}

      {/* Main Split: Daily Roster + Weekly Trend */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-8 bg-white border border-slate-200 rounded-xl overflow-hidden min-w-0">
          <div className="px-5 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900">Today&apos;s roster</h2>
              <p className="text-xs text-slate-500 mt-0.5 tabular-nums">{roster.length} records</p>
            </div>
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto max-w-full">
              {(['All', 'Present', 'Remote', 'Late', 'On Leave'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md whitespace-nowrap shrink-0 min-h-[30px] transition-colors ${
                    statusFilter === st
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/70 text-[12px] font-medium text-slate-500">
                  <th className="py-2.5 px-4">Employee</th>
                  <th className="py-2.5 px-4">Status</th>
                  <th className="py-2.5 px-4">Mode</th>
                  <th className="py-2.5 px-4 text-right">Clock In</th>
                  <th className="py-2.5 px-4 text-right">Logged</th>
                  {can('attendance.override') && <th className="py-2.5 px-4 text-right">Adjust</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {roster.map(({ emp, rec }) => {
                  const status: AttendanceStatus = rec?.status ?? 'Absent';
                  return (
                    <tr key={emp.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <Avatar name={`${emp.firstName} ${emp.lastName}`} src={emp.avatarUrl} size="xs" />
                          <div className="min-w-0">
                            <div className="text-sm font-medium text-slate-900 truncate">
                              {emp.firstName} {emp.lastName}
                            </div>
                            <div className="text-xs text-slate-500 truncate">{emp.department}</div>
                          </div>
                        </div>
                      </td>
                      <td className={`py-3 px-4 text-xs font-medium whitespace-nowrap ${STATUS_COLOR[status]}`}>
                        {status}
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600 whitespace-nowrap">
                        {rec?.workMode ?? emp.workMode}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-xs text-slate-700 whitespace-nowrap">
                        {formatTimeDisplay(rec?.clockIn ?? null)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-xs text-slate-700 whitespace-nowrap">
                        {rec?.totalMinutes ? formatMinutesToHm(rec.totalMinutes) : '—'}
                      </td>
                      {can('attendance.override') && (
                        <td className="py-3 px-4 text-right">
                          <button
                            type="button"
                            onClick={() =>
                              setOverrideTarget({
                                employeeId: emp.id,
                                name: `${emp.firstName} ${emp.lastName}`,
                                status,
                                workMode: rec?.workMode ?? emp.workMode,
                                notes: rec?.notes ?? '',
                              })
                            }
                            aria-label={`Adjust attendance for ${emp.firstName}`}
                            className="p-1.5 text-slate-500 hover:text-blue-700 rounded-md hover:bg-blue-50 transition-colors"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        {/* Right column: Weekly Chart + Leave Requests */}
        <div className="lg:col-span-4 space-y-6 min-w-0">
          <section className="bg-white border border-slate-200 rounded-xl p-5">
            <h2 className="font-display text-base font-semibold text-slate-900">Weekly attendance mix</h2>
            <p className="text-xs text-slate-500 mt-0.5 mb-4">In-office, remote, late, and absent counts</p>
            <div className="h-[210px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={WEEKLY_ATTENDANCE_SERIES} margin={{ top: 4, right: 4, left: -24, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis dataKey="day" tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#FFFFFF',
                      borderColor: '#E2E8F0',
                      borderRadius: '8px',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="onTime" stackId="a" name="In Office" fill="#0F172A" />
                  <Bar dataKey="remote" stackId="a" name="Remote" fill="#1D4ED8" />
                  <Bar dataKey="late" stackId="a" name="Late" fill="#D97706" />
                  <Bar dataKey="absent" stackId="a" name="Leave/Absent" fill="#CBD5E1" radius={[3, 3, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>

          <section className="bg-white border border-slate-200 rounded-xl p-5">
            <h2 className="font-display text-base font-semibold text-slate-900">Leave requests</h2>
            <p className="text-xs text-slate-500 mt-0.5 mb-3 tabular-nums">
              {visibleLeaves.length} total requests
            </p>
            <div className="divide-y divide-slate-100">
              {visibleLeaves.map((req) => {
                const emp = state.employees.find((e) => e.id === req.employeeId);
                return (
                  <div key={req.id} className="py-3 first:pt-1 last:pb-1 space-y-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-slate-900 truncate">
                          {emp ? `${emp.firstName} ${emp.lastName}` : 'Employee'}
                        </div>
                        <div className="text-xs text-slate-500 tabular-nums">
                          {req.type} · {req.startDate} ({req.days}d)
                        </div>
                      </div>
                      <span
                        className={`text-xs font-medium shrink-0 ${
                          req.status === 'Approved'
                            ? 'text-emerald-700'
                            : req.status === 'Rejected'
                            ? 'text-red-700'
                            : 'text-amber-700'
                        }`}
                      >
                        {req.status}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600">{req.reason}</p>
                    {req.status === 'Pending' && can('attendance.approveLeave') && (
                      <div className="flex items-center gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => decideLeaveRequest(req.id, 'Approved')}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-emerald-700 bg-emerald-50 hover:bg-emerald-100 rounded-md"
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>Approve</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => decideLeaveRequest(req.id, 'Rejected')}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-red-700 bg-red-50 hover:bg-red-100 rounded-md"
                        >
                          <X className="w-3.5 h-3.5" />
                          <span>Reject</span>
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      </div>

      {/* Override Attendance Modal */}
      {overrideTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="fixed inset-0 bg-slate-900/40" onClick={() => setOverrideTarget(null)} />
          <form
            onSubmit={(e) => {
              e.preventDefault();
              overrideAttendance(
                overrideTarget.employeeId,
                todayKey,
                overrideTarget.status,
                overrideTarget.workMode,
                overrideTarget.notes
              );
              setOverrideTarget(null);
            }}
            className="relative bg-white border border-slate-200 rounded-xl shadow-2xl w-full max-w-md p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold text-slate-900">
                Adjust attendance · {overrideTarget.name}
              </h3>
              <button type="button" onClick={() => setOverrideTarget(null)} aria-label="Close">
                <X className="w-4 h-4 text-slate-500" />
              </button>
            </div>
            <label className="block space-y-1 text-sm">
              <span className="text-xs font-medium text-slate-600">Status</span>
              <select
                value={overrideTarget.status}
                onChange={(e) =>
                  setOverrideTarget({ ...overrideTarget, status: e.target.value as AttendanceStatus })
                }
                className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white"
              >
                {(['Present', 'Remote', 'Late', 'On Break', 'On Leave', 'Absent', 'Clocked Out'] as AttendanceStatus[]).map(
                  (s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  )
                )}
              </select>
            </label>
            <label className="block space-y-1 text-sm">
              <span className="text-xs font-medium text-slate-600">Work mode</span>
              <select
                value={overrideTarget.workMode}
                onChange={(e) =>
                  setOverrideTarget({ ...overrideTarget, workMode: e.target.value as WorkMode })
                }
                className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white"
              >
                <option value="Office">Office</option>
                <option value="Remote">Remote</option>
              </select>
            </label>
            <label className="block space-y-1 text-sm">
              <span className="text-xs font-medium text-slate-600">Audit note</span>
              <input
                value={overrideTarget.notes}
                onChange={(e) => setOverrideTarget({ ...overrideTarget, notes: e.target.value })}
                placeholder="Reason for manual adjustment"
                className="w-full px-3 py-2 border border-slate-200 rounded-lg"
              />
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setOverrideTarget(null)}
                className="px-4 py-2 text-xs font-medium text-slate-600 hover:text-slate-900"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-xs font-medium bg-blue-700 text-white rounded-lg hover:bg-blue-800"
              >
                Save Override
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Request Leave Modal */}
      {leaveModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="fixed inset-0 bg-slate-900/40" onClick={() => setLeaveModalOpen(false)} />
          <form
            onSubmit={handleSubmitLeave}
            className="relative bg-white border border-slate-200 rounded-xl shadow-2xl w-full max-w-md p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold text-slate-900">Request time off</h3>
              <button type="button" onClick={() => setLeaveModalOpen(false)} aria-label="Close">
                <X className="w-4 h-4 text-slate-500" />
              </button>
            </div>
            <p className="text-xs text-slate-500 tabular-nums">
              Available annual balance: <strong className="text-slate-900">{activeUser.ptoBalanceDays} days</strong>
            </p>
            <label className="block space-y-1 text-sm">
              <span className="text-xs font-medium text-slate-600">Leave type</span>
              <select
                value={leaveForm.type}
                onChange={(e) => setLeaveForm({ ...leaveForm, type: e.target.value as LeaveType })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white"
              >
                <option value="Annual">Annual leave</option>
                <option value="Sick">Sick leave</option>
                <option value="Personal">Personal day</option>
                <option value="Parental">Parental leave</option>
              </select>
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="block space-y-1 text-sm">
                <span className="text-xs font-medium text-slate-600">Start date</span>
                <input
                  type="date"
                  required
                  value={leaveForm.startDate}
                  onChange={(e) => setLeaveForm({ ...leaveForm, startDate: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono text-xs"
                />
              </label>
              <label className="block space-y-1 text-sm">
                <span className="text-xs font-medium text-slate-600">End date</span>
                <input
                  type="date"
                  required
                  value={leaveForm.endDate}
                  onChange={(e) => setLeaveForm({ ...leaveForm, endDate: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono text-xs"
                />
              </label>
            </div>
            <label className="block space-y-1 text-sm">
              <span className="text-xs font-medium text-slate-600">Reason</span>
              <textarea
                required
                rows={3}
                value={leaveForm.reason}
                onChange={(e) => setLeaveForm({ ...leaveForm, reason: e.target.value })}
                placeholder="Brief context for your manager..."
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
              />
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setLeaveModalOpen(false)}
                className="px-4 py-2 text-xs font-medium text-slate-600 hover:text-slate-900"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-xs font-medium bg-blue-700 text-white rounded-lg hover:bg-blue-800"
              >
                Submit Request
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
