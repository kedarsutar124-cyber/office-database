import React, { useEffect, useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import { ArrowRight, Check, X, Play, Square, Coffee } from 'lucide-react';
import { NavSection, WorkMode } from '../types/office';
import {
  DEPARTMENTS,
  HOURLY_ATTENDANCE_BASELINE,
  formatCurrency,
  formatMinutesToHm,
  formatTimeDisplay,
  getTodayKey,
} from '../data/seedData';
import { useOffice } from '../context/OfficeContext';
import { Avatar } from './Avatar';

interface OverviewViewProps {
  onNavigate: (section: NavSection) => void;
}

const STATUS_TEXT_COLOR: Record<string, string> = {
  Present: 'text-emerald-700',
  Remote: 'text-blue-700',
  Late: 'text-amber-700',
  'On Break': 'text-amber-700',
  'On Leave': 'text-slate-500',
  Absent: 'text-red-700',
  'Clocked Out': 'text-slate-600',
};

export const OverviewView: React.FC<OverviewViewProps> = ({ onNavigate }) => {
  const {
    state,
    activeUser,
    activeRoleDef,
    can,
    clockIn,
    clockOut,
    toggleBreak,
    decideLeaveRequest,
    updateGoalProgress,
  } = useOffice();

  const [now, setNow] = useState(() => new Date());
  const [selectedMode, setSelectedMode] = useState<WorkMode>(activeUser.workMode);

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

  const elapsedSeconds = useMemo(() => {
    if (!myTodayRecord?.clockIn) return 0;
    const baseMs = myTodayRecord.clockOut
      ? new Date(myTodayRecord.clockOut).getTime()
      : now.getTime();
    const startMs = new Date(myTodayRecord.clockIn).getTime();
    if (Number.isNaN(startMs)) return myTodayRecord.totalMinutes * 60;
    const currentBreakSec = myTodayRecord.breakStart
      ? Math.max(0, Math.floor((now.getTime() - new Date(myTodayRecord.breakStart).getTime()) / 1000))
      : 0;
    const totalSec = Math.floor((baseMs - startMs) / 1000) - myTodayRecord.breakMinutes * 60 - currentBreakSec;
    return Math.max(0, totalSec);
  }, [myTodayRecord, now]);

  const formatTimer = (secs: number) => {
    const h = Math.floor(secs / 3600);
    const m = Math.floor((secs % 3600) / 60);
    const s = secs % 60;
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  // KPI Metrics
  const presentToday = todayRecords.filter((r) =>
    ['Present', 'Remote', 'Late', 'On Break'].includes(r.status)
  ).length;
  const attendancePct =
    activeEmployees.length > 0 ? Math.round((presentToday / activeEmployees.length) * 100) : 0;

  const avgPerformance = useMemo(() => {
    if (activeEmployees.length === 0) return 0;
    const sum = activeEmployees.reduce((acc, e) => acc + e.performanceScore, 0);
    return (sum / activeEmployees.length).toFixed(2);
  }, [activeEmployees]);

  const currentCycle = state.payrollCycles[0];
  const monthlyGrossTotal = useMemo(
    () =>
      currentCycle
        ? currentCycle.items.reduce((acc, item) => acc + item.baseMonthly + item.overtimePay + item.bonus, 0)
        : 0,
    [currentCycle]
  );

  const pendingLeaves = useMemo(
    () => state.leaveRequests.filter((r) => r.status === 'Pending'),
    [state.leaveRequests]
  );

  const deptPerformanceData = useMemo(() => {
    return DEPARTMENTS.map((dept) => {
      const members = activeEmployees.filter((e) => e.department === dept);
      const avg =
        members.length > 0
          ? Number((members.reduce((acc, e) => acc + e.performanceScore, 0) / members.length).toFixed(2))
          : 0;
      const present = members.filter((m) => {
        const rec = todayRecords.find((r) => r.employeeId === m.id);
        return rec && ['Present', 'Remote', 'Late', 'On Break'].includes(rec.status);
      }).length;
      return {
        dept: dept === 'People & Finance' ? 'People' : dept,
        score: avg,
        headcount: members.length,
        present,
      };
    });
  }, [activeEmployees, todayRecords]);

  const hourlyChartData = useMemo(() => {
    return HOURLY_ATTENDANCE_BASELINE.map((pt, idx) =>
      idx === HOURLY_ATTENDANCE_BASELINE.length - 2
        ? { ...pt, checkedIn: Math.max(pt.checkedIn, presentToday) }
        : pt
    );
  }, [presentToday]);

  const recentCheckIns = useMemo(() => {
    return todayRecords
      .filter((r) => r.clockIn)
      .slice(0, 6)
      .map((rec) => ({
        rec,
        emp: state.employees.find((e) => e.id === rec.employeeId),
      }))
      .filter((x) => Boolean(x.emp));
  }, [todayRecords, state.employees]);

  const myLatestPayItem = useMemo(
    () => currentCycle?.items.find((i) => i.employeeId === activeUser.id),
    [currentCycle, activeUser.id]
  );

  const formattedDate = now.toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });

  // Tailored Employee Self-Service View
  if (state.activeRole === 'employee') {
    return (
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
              Good {now.getHours() < 12 ? 'morning' : now.getHours() < 17 ? 'afternoon' : 'evening'}, {activeUser.firstName}
            </h1>
            <p className="text-sm text-slate-500 mt-1">
              {formattedDate} · {activeUser.title} · {activeUser.department}
            </p>
          </div>
        </div>

        {/* Live Personal Time Clock */}
        <section className="bg-white border border-slate-200 rounded-xl p-5 lg:p-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div>
              <div className="text-xs font-medium text-slate-500">Live shift timer</div>
              <div className="font-mono tabular-nums text-3xl sm:text-4xl font-semibold text-slate-900 mt-1 tracking-tight">
                {formatTimer(elapsedSeconds)}
              </div>
              <div className="text-xs text-slate-500 mt-2 flex flex-wrap items-center gap-2">
                <span className={STATUS_TEXT_COLOR[myTodayRecord?.status ?? 'Absent'] + ' font-medium'}>
                  {myTodayRecord?.status ?? 'Not clocked in'}
                </span>
                <span aria-hidden="true">·</span>
                <span>Started {formatTimeDisplay(myTodayRecord?.clockIn ?? null)}</span>
                <span aria-hidden="true">·</span>
                <span>Break {formatMinutesToHm(myTodayRecord?.breakMinutes ?? 0)}</span>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
              {!isClockedIn ? (
                <>
                  <div className="inline-flex p-1 bg-slate-100 rounded-lg">
                    {(['Office', 'Remote'] as WorkMode[]).map((mode) => (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => setSelectedMode(mode)}
                        className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors min-h-[36px] flex-1 whitespace-nowrap ${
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
                    <span>{isOnBreak ? 'Resume Work' : 'Take Break'}</span>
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

        {/* Personal KPI Strip */}
        <section className="grid grid-cols-2 lg:grid-cols-4 bg-white border border-slate-200 rounded-xl divide-y lg:divide-y-0 lg:divide-x divide-slate-200 overflow-hidden">
          <div className="p-5">
            <div className="text-xs text-slate-500">Attendance rate</div>
            <div className="font-mono tabular-nums text-2xl font-semibold text-slate-900 mt-1.5">
              {activeUser.attendanceRate.toFixed(1)}%
            </div>
            <div className="text-xs text-slate-500 mt-1">Rolling 90 days</div>
          </div>
          <div className="p-5 border-l border-slate-200 lg:border-l-0">
            <div className="text-xs text-slate-500">PTO remaining</div>
            <div className="font-mono tabular-nums text-2xl font-semibold text-slate-900 mt-1.5">
              {activeUser.ptoBalanceDays}d
            </div>
            <div className="text-xs text-slate-500 mt-1">of {activeUser.ptoTotalDays} annual days</div>
          </div>
          <div className="p-5">
            <div className="text-xs text-slate-500">Latest net pay</div>
            <div className="font-mono tabular-nums text-2xl font-semibold text-slate-900 mt-1.5">
              {myLatestPayItem ? formatCurrency(myLatestPayItem.netPay) : '—'}
            </div>
            <div className="text-xs text-slate-500 mt-1">{currentCycle?.label}</div>
          </div>
          <div className="p-5 border-l border-slate-200 lg:border-l-0">
            <div className="text-xs text-slate-500">Performance score</div>
            <div className="font-mono tabular-nums text-2xl font-semibold text-slate-900 mt-1.5">
              {activeUser.performanceScore.toFixed(1)}
            </div>
            <div className="text-xs text-slate-500 mt-1">Out of 5.0 · Q4 2026</div>
          </div>
        </section>

        {/* Active Goals & Quick Navigation */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <section className="lg:col-span-2 bg-white border border-slate-200 rounded-xl p-5 lg:p-6">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="font-display text-base font-semibold text-slate-900">Your active goals</h2>
                <p className="text-xs text-slate-500 mt-0.5">Adjust progress as milestones ship</p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('performance')}
                className="text-xs font-medium text-blue-700 hover:text-blue-800 inline-flex items-center gap-1 whitespace-nowrap"
              >
                <span>View reviews</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="divide-y divide-slate-100">
              {activeUser.goals.map((goal) => (
                <div key={goal.id} className="py-4 first:pt-1 last:pb-1 space-y-2.5">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <div className="text-sm font-medium text-slate-900">{goal.title}</div>
                      <div className="text-xs text-slate-500 mt-0.5">
                        Due {goal.dueDate} · {goal.status}
                      </div>
                    </div>
                    <span className="font-mono tabular-nums text-sm font-semibold text-slate-900 shrink-0">
                      {goal.progress}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={goal.progress}
                    onChange={(e) => updateGoalProgress(activeUser.id, goal.id, Number(e.target.value))}
                    aria-label={`Progress for ${goal.title}`}
                    className="w-full accent-blue-700 cursor-pointer"
                  />
                </div>
              ))}
              {activeUser.goals.length === 0 && (
                <p className="text-sm text-slate-500 py-6">No active goals assigned for this quarter.</p>
              )}
            </div>
          </section>

          <section className="bg-white border border-slate-200 rounded-xl p-5 lg:p-6 flex flex-col justify-between">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900">Quick actions</h2>
              <p className="text-xs text-slate-500 mt-0.5">Self-service shortcuts</p>
              <div className="mt-4 divide-y divide-slate-100">
                {[
                  { label: 'Download December payslip', hint: 'Payroll & tax breakdown', target: 'payroll' as NavSection },
                  { label: 'Request time off', hint: `${activeUser.ptoBalanceDays} annual days left`, target: 'attendance' as NavSection },
                  { label: 'Browse team directory', hint: `${activeEmployees.length} colleagues`, target: 'employees' as NavSection },
                ].map((item) => (
                  <button
                    key={item.label}
                    type="button"
                    onClick={() => onNavigate(item.target)}
                    className="w-full py-3.5 text-left flex items-center justify-between gap-3 hover:text-blue-700 transition-colors group"
                  >
                    <div>
                      <div className="text-sm font-medium text-slate-900 group-hover:text-blue-700">{item.label}</div>
                      <div className="text-xs text-slate-500">{item.hint}</div>
                    </div>
                    <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-blue-700 shrink-0" />
                  </button>
                ))}
              </div>
            </div>
          </section>
        </div>
      </div>
    );
  }

  // Executive / HR / Manager Dashboard
  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
            Office Overview
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            {formattedDate} · {activeRoleDef.name} workspace
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs text-slate-500">
          <span className="font-mono tabular-nums text-slate-800 font-medium">
            {now.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
          </span>
          <span aria-hidden="true">·</span>
          <span>Live local time</span>
        </div>
      </div>

      {/* 4-Column Executive KPI Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 bg-white border border-slate-200 rounded-xl divide-y lg:divide-y-0 lg:divide-x divide-slate-200 overflow-hidden">
        <div className="p-5">
          <div className="text-xs text-slate-500">Active headcount</div>
          <div className="font-mono tabular-nums text-2xl sm:text-3xl font-semibold text-slate-900 mt-1.5">
            {activeEmployees.length}
          </div>
          <div className="text-xs text-slate-500 mt-1">
            {activeEmployees.filter((e) => e.workMode === 'Remote').length} remote ·{' '}
            {activeEmployees.filter((e) => e.status === 'On Leave').length} on leave
          </div>
        </div>

        <div className="p-5 border-l border-slate-200 lg:border-l-0">
          <div className="text-xs text-slate-500">Present today</div>
          <div className="font-mono tabular-nums text-2xl sm:text-3xl font-semibold text-slate-900 mt-1.5">
            {attendancePct}%
          </div>
          <div className="text-xs text-emerald-700 font-medium mt-1 tabular-nums">
            {presentToday} of {activeEmployees.length} checked in
          </div>
        </div>

        <div className="p-5">
          <div className="text-xs text-slate-500">Monthly payroll run</div>
          <div className="font-mono tabular-nums text-2xl sm:text-3xl font-semibold text-slate-900 mt-1.5">
            {can('payroll.viewAll') ? formatCurrency(monthlyGrossTotal) : 'Restricted'}
          </div>
          <div className="text-xs text-slate-500 mt-1">
            {can('payroll.viewAll')
              ? `${currentCycle?.label} · ${currentCycle?.status}`
              : 'Requires payroll access'}
          </div>
        </div>

        <div className="p-5 border-l border-slate-200 lg:border-l-0">
          <div className="text-xs text-slate-500">Avg performance</div>
          <div className="font-mono tabular-nums text-2xl sm:text-3xl font-semibold text-slate-900 mt-1.5">
            {avgPerformance}
          </div>
          <div className="text-xs text-slate-500 mt-1 tabular-nums">
            Out of 5.0 · {state.reviews.length} reviews
          </div>
        </div>
      </section>

      {/* Primary Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5 lg:p-6 min-w-0">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-5">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900">
                Today&apos;s attendance curve
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Cumulative check-ins compared against scheduled headcount
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('attendance')}
              className="text-xs font-medium text-blue-700 hover:text-blue-800 inline-flex items-center gap-1 whitespace-nowrap self-start sm:self-auto"
            >
              <span>Open time tracker</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="h-[250px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={hourlyChartData} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="checkInFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#1D4ED8" stopOpacity={0.14} />
                    <stop offset="95%" stopColor="#1D4ED8" stopOpacity={0.01} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis
                  dataKey="hour"
                  tick={{ fontSize: 11, fill: '#64748B' }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: '#64748B' }}
                  axisLine={false}
                  tickLine={false}
                  domain={[0, 20]}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    borderColor: '#E2E8F0',
                    borderRadius: '8px',
                    fontSize: '12px',
                    boxShadow: '0 4px 12px rgba(15, 23, 42, 0.08)',
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="expected"
                  name="Expected"
                  stroke="#94A3B8"
                  strokeWidth={1.5}
                  strokeDasharray="4 4"
                  fill="none"
                />
                <Area
                  type="monotone"
                  dataKey="checkedIn"
                  name="Checked In"
                  stroke="#1D4ED8"
                  strokeWidth={2}
                  fill="url(#checkInFill)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 lg:p-6 min-w-0">
          <div className="flex items-center justify-between gap-2 mb-5">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900">
                Performance by department
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">Average Q4 score on a 5.0 scale</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('performance')}
              className="text-xs font-medium text-blue-700 hover:text-blue-800 inline-flex items-center gap-1 whitespace-nowrap"
            >
              <span>Analytics</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="h-[250px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={deptPerformanceData} margin={{ top: 8, right: 8, left: -24, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis
                  dataKey="dept"
                  tick={{ fontSize: 11, fill: '#64748B' }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  domain={[0, 5]}
                  ticks={[0, 1, 2, 3, 4, 5]}
                  tick={{ fontSize: 11, fill: '#64748B' }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  cursor={{ fill: '#F1F5F9' }}
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    borderColor: '#E2E8F0',
                    borderRadius: '8px',
                    fontSize: '12px',
                    boxShadow: '0 4px 12px rgba(15, 23, 42, 0.08)',
                  }}
                />
                <Bar dataKey="score" name="Avg Score" fill="#0F172A" radius={[4, 4, 0, 0]} maxBarSize={36} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      {/* Live Stream & Approvals Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5 lg:p-6 min-w-0">
          <div className="flex items-center justify-between gap-2 mb-4">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900">Recent check-ins</h2>
              <p className="text-xs text-slate-500 mt-0.5">Live attendance roster for today</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('employees')}
              className="text-xs font-medium text-blue-700 hover:text-blue-800 whitespace-nowrap"
            >
              All employees
            </button>
          </div>

          <div className="divide-y divide-slate-100">
            {recentCheckIns.map(({ rec, emp }) =>
              emp ? (
                <div key={rec.id} className="py-3 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <Avatar name={`${emp.firstName} ${emp.lastName}`} src={emp.avatarUrl} size="sm" />
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-slate-900 truncate">
                        {emp.firstName} {emp.lastName}
                      </div>
                      <div className="text-xs text-slate-500 truncate">
                        {emp.department} · {rec.workMode}
                      </div>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className={`text-xs font-medium ${STATUS_TEXT_COLOR[rec.status] ?? 'text-slate-700'}`}>
                      {rec.status}
                    </div>
                    <div className="font-mono tabular-nums text-xs text-slate-500">
                      {formatTimeDisplay(rec.clockIn)}
                    </div>
                  </div>
                </div>
              ) : null
            )}
          </div>
        </section>

        <section className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 lg:p-6 min-w-0">
          <div className="flex items-center justify-between gap-2 mb-4">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900">Pending leave approvals</h2>
              <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                {pendingLeaves.length} awaiting review
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('attendance')}
              className="text-xs font-medium text-blue-700 hover:text-blue-800 whitespace-nowrap"
            >
              Manage all
            </button>
          </div>

          {pendingLeaves.length === 0 ? (
            <div className="py-10 text-center text-sm text-slate-500">
              All leave requests have been reviewed.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {pendingLeaves.map((req) => {
                const emp = state.employees.find((e) => e.id === req.employeeId);
                return (
                  <div key={req.id} className="py-3.5 first:pt-1 last:pb-1 space-y-2">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-slate-900 truncate">
                          {emp ? `${emp.firstName} ${emp.lastName}` : 'Unknown employee'}
                        </div>
                        <div className="text-xs text-slate-500 mt-0.5 tabular-nums">
                          {req.type} · {req.startDate} ({req.days}d)
                        </div>
                      </div>

                      {can('attendance.approveLeave') ? (
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => decideLeaveRequest(req.id, 'Approved')}
                            aria-label={`Approve leave for ${emp?.firstName ?? ''}`}
                            className="p-2 rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100 transition-colors min-w-[36px] min-h-[36px] flex items-center justify-center"
                          >
                            <Check className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => decideLeaveRequest(req.id, 'Rejected')}
                            aria-label={`Reject leave for ${emp?.firstName ?? ''}`}
                            className="p-2 rounded-lg bg-red-50 text-red-700 hover:bg-red-100 transition-colors min-w-[36px] min-h-[36px] flex items-center justify-center"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                      ) : (
                        <span className="text-xs text-amber-700 font-medium shrink-0">Pending</span>
                      )}
                    </div>
                    <p className="text-xs text-slate-600 line-clamp-2">{req.reason}</p>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
