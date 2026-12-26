import React, { useMemo, useState } from 'react';
import { Search, Plus, Download, X, Lock, ChevronRight, UserMinus } from 'lucide-react';
import {
  Department,
  Employee,
  EmploymentStatus,
  EmploymentType,
  RoleId,
  WorkMode,
} from '../types/office';
import {
  DEPARTMENTS,
  downloadCsv,
  formatCurrency,
  formatTimeDisplay,
} from '../data/seedData';
import { useOffice } from '../context/OfficeContext';
import { Avatar } from './Avatar';

interface EmployeesViewProps {
  openAddSignal?: number;
}

const STATUS_STYLE: Record<EmploymentStatus, string> = {
  Active: 'text-emerald-700',
  Remote: 'text-blue-700',
  'On Leave': 'text-amber-700',
  Offboarded: 'text-slate-400',
};

const EMPTY_FORM = {
  firstName: '',
  lastName: '',
  email: '',
  phone: '',
  title: '',
  department: 'Engineering' as Department,
  roleId: 'employee' as RoleId,
  employmentType: 'Full-time' as EmploymentType,
  status: 'Active' as EmploymentStatus,
  location: 'San Francisco HQ',
  workMode: 'Office' as WorkMode,
  startDate: '2026-12-26',
  annualSalary: '120000',
  bonusTargetPct: '10',
  bankName: 'Mercury',
  bankLast4: '0000',
  emergencyName: '',
  emergencyRelation: '',
  emergencyPhone: '',
  skills: '',
};

export const EmployeesView: React.FC<EmployeesViewProps> = ({ openAddSignal = 0 }) => {
  const {
    state,
    activeUser,
    can,
    canViewEmployeeSensitive,
    addEmployee,
    updateEmployee,
    offboardEmployee,
    notify,
  } = useOffice();

  const [query, setQuery] = useState('');
  const [deptFilter, setDeptFilter] = useState<'All' | Department>('All');
  const [statusFilter, setStatusFilter] = useState<'All' | EmploymentStatus>('All');
  const [selectedEmpId, setSelectedEmpId] = useState<string | null>(null);
  const [drawerTab, setDrawerTab] = useState<'profile' | 'compensation' | 'attendance' | 'performance'>('profile');
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [confirmOffboardId, setConfirmOffboardId] = useState<string | null>(null);
  const [lastAddSignal, setLastAddSignal] = useState(openAddSignal);

  if (openAddSignal !== lastAddSignal) {
    setLastAddSignal(openAddSignal);
    if (can('employees.create')) {
      setEditingId(null);
      setForm(EMPTY_FORM);
      setShowModal(true);
    }
  }

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return state.employees.filter((emp) => {
      if (deptFilter !== 'All' && emp.department !== deptFilter) return false;
      if (statusFilter !== 'All' && emp.status !== statusFilter) return false;
      if (!q) return true;
      return (
        `${emp.firstName} ${emp.lastName}`.toLowerCase().includes(q) ||
        emp.title.toLowerCase().includes(q) ||
        emp.email.toLowerCase().includes(q) ||
        emp.employeeCode.toLowerCase().includes(q) ||
        emp.department.toLowerCase().includes(q)
      );
    });
  }, [state.employees, query, deptFilter, statusFilter]);

  const selectedEmp = useMemo(
    () => state.employees.find((e) => e.id === selectedEmpId) ?? null,
    [state.employees, selectedEmpId]
  );

  const selectedAttendance = useMemo(() => {
    if (!selectedEmp) return [];
    return state.attendance.filter((a) => a.employeeId === selectedEmp.id).slice(0, 6);
  }, [state.attendance, selectedEmp]);

  const selectedReviews = useMemo(() => {
    if (!selectedEmp) return [];
    return state.reviews.filter((r) => r.employeeId === selectedEmp.id);
  }, [state.reviews, selectedEmp]);

  const openCreateModal = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setShowModal(true);
  };

  const openEditModal = (emp: Employee) => {
    setEditingId(emp.id);
    setForm({
      firstName: emp.firstName,
      lastName: emp.lastName,
      email: emp.email,
      phone: emp.phone,
      title: emp.title,
      department: emp.department,
      roleId: emp.roleId,
      employmentType: emp.employmentType,
      status: emp.status,
      location: emp.location,
      workMode: emp.workMode,
      startDate: emp.startDate,
      annualSalary: String(emp.annualSalary),
      bonusTargetPct: String(emp.bonusTargetPct),
      bankName: emp.bankName,
      bankLast4: emp.bankLast4,
      emergencyName: emp.emergencyContact.name,
      emergencyRelation: emp.emergencyContact.relation,
      emergencyPhone: emp.emergencyContact.phone,
      skills: emp.skills.join(', '),
    });
    setShowModal(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.firstName.trim() || !form.lastName.trim() || !form.email.trim() || !form.title.trim()) {
      notify('Please complete first name, last name, email, and title.', 'warning');
      return;
    }
    const skills = form.skills
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    if (editingId) {
      updateEmployee(editingId, {
        firstName: form.firstName.trim(),
        lastName: form.lastName.trim(),
        email: form.email.trim(),
        phone: form.phone.trim() || '—',
        title: form.title.trim(),
        department: form.department,
        roleId: form.roleId,
        employmentType: form.employmentType,
        status: form.status,
        location: form.location.trim(),
        workMode: form.workMode,
        startDate: form.startDate,
        annualSalary: Math.max(0, Number(form.annualSalary) || 0),
        bonusTargetPct: Math.max(0, Math.min(100, Number(form.bonusTargetPct) || 0)),
        bankName: form.bankName.trim(),
        bankLast4: form.bankLast4.trim().slice(-4),
        emergencyContact: {
          name: form.emergencyName.trim() || 'Not provided',
          relation: form.emergencyRelation.trim() || 'Contact',
          phone: form.emergencyPhone.trim() || '—',
        },
        skills,
      });
    } else {
      addEmployee({
        firstName: form.firstName.trim(),
        lastName: form.lastName.trim(),
        email: form.email.trim(),
        phone: form.phone.trim() || '—',
        title: form.title.trim(),
        department: form.department,
        roleId: form.roleId,
        managerId: 'emp-01',
        employmentType: form.employmentType,
        status: form.status,
        location: form.location.trim(),
        workMode: form.workMode,
        startDate: form.startDate,
        emergencyContact: {
          name: form.emergencyName.trim() || 'Not provided',
          relation: form.emergencyRelation.trim() || 'Contact',
          phone: form.emergencyPhone.trim() || '—',
        },
        skills: skills.length > 0 ? skills : ['Collaboration'],
        annualSalary: Math.max(0, Number(form.annualSalary) || 0),
        bonusTargetPct: Math.max(0, Math.min(100, Number(form.bonusTargetPct) || 0)),
        payFrequency: 'Monthly',
        bankName: form.bankName.trim() || 'Mercury',
        bankLast4: form.bankLast4.trim().slice(-4) || '0000',
        taxRatePct: 24,
        benefitsMonthly: 460,
        ptoBalanceDays: 20,
        ptoTotalDays: 20,
      });
    }
    setShowModal(false);
  };

  const handleExport = () => {
    const includeSalary = can('employees.viewSensitive');
    const headers = [
      'Code',
      'First Name',
      'Last Name',
      'Title',
      'Department',
      'Role',
      'Status',
      'Work Mode',
      'Email',
      'Location',
      'Performance',
      ...(includeSalary ? ['Phone', 'Annual Salary'] : []),
    ];
    const rows = filtered.map((e) => [
      e.employeeCode,
      e.firstName,
      e.lastName,
      e.title,
      e.department,
      e.roleId,
      e.status,
      e.workMode,
      e.email,
      e.location,
      e.performanceScore,
      ...(includeSalary ? [e.phone, e.annualSalary] : []),
    ]);
    downloadCsv('cadence-employees.csv', headers, rows);
    notify(`Exported ${filtered.length} employee records.`);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
            Employee Directory
          </h1>
          <p className="text-sm text-slate-500 mt-1 tabular-nums">
            {filtered.length} of {state.employees.length} records shown
            {!can('employees.viewSensitive') && ' · Sensitive fields restricted by role'}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleExport}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors min-h-[40px] whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </button>
          {can('employees.create') && (
            <button
              type="button"
              onClick={openCreateModal}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors min-h-[40px] whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>Add Employee</span>
            </button>
          )}
        </div>
      </div>

      {/* Filters Toolbar */}
      <div className="bg-white border border-slate-200 rounded-xl p-3 sm:p-4 flex flex-col lg:flex-row lg:items-center gap-3">
        <div className="relative flex-1 min-w-0">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by name, title, ID, or email..."
            className="w-full pl-9 pr-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700/20 focus:border-blue-700 min-h-[40px]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={deptFilter}
            onChange={(e) => setDeptFilter(e.target.value as 'All' | Department)}
            aria-label="Filter by department"
            className="px-3 py-2 text-xs font-medium bg-white border border-slate-200 rounded-lg text-slate-700 min-h-[40px] focus:outline-none focus:ring-2 focus:ring-blue-700/20"
          >
            <option value="All">All departments</option>
            {DEPARTMENTS.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>

          <div className="inline-flex items-center p-1 bg-slate-100 rounded-lg overflow-x-auto max-w-full">
            {(['All', 'Active', 'Remote', 'On Leave'] as const).map((status) => (
              <button
                key={status}
                type="button"
                onClick={() => setStatusFilter(status)}
                className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 min-h-[32px] ${
                  statusFilter === status
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {status}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Desktop Data Table */}
      <div className="hidden md:block bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-[12px] font-medium text-slate-500">
                <th className="py-3 px-4">Employee</th>
                <th className="py-3 px-4">Department</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Location</th>
                <th className="py-3 px-4 text-right">Attendance</th>
                <th className="py-3 px-4 text-right">Score</th>
                {can('employees.viewSensitive') && <th className="py-3 px-4 text-right">Salary</th>}
                <th className="py-3 px-4 text-right">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filtered.map((emp) => (
                <tr
                  key={emp.id}
                  onClick={() => {
                    setSelectedEmpId(emp.id);
                    setDrawerTab('profile');
                  }}
                  className="hover:bg-slate-50/80 transition-colors cursor-pointer"
                >
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-3 min-w-0">
                      <Avatar name={`${emp.firstName} ${emp.lastName}`} src={emp.avatarUrl} size="sm" />
                      <div className="min-w-0">
                        <div className="font-medium text-slate-900 truncate">
                          {emp.firstName} {emp.lastName}
                        </div>
                        <div className="text-xs text-slate-500 truncate">
                          {emp.title} · {emp.employeeCode}
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className="py-3 px-4 text-slate-700 whitespace-nowrap">{emp.department}</td>
                  <td className={`py-3 px-4 text-xs font-medium whitespace-nowrap ${STATUS_STYLE[emp.status]}`}>
                    {emp.status}
                  </td>
                  <td className="py-3 px-4 text-xs text-slate-600 whitespace-nowrap">{emp.location}</td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-xs text-slate-700">
                    {emp.attendanceRate.toFixed(1)}%
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-xs font-medium text-slate-900">
                    {emp.performanceScore.toFixed(1)}
                  </td>
                  {can('employees.viewSensitive') && (
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-xs text-slate-800">
                      {formatCurrency(emp.annualSalary)}
                    </td>
                  )}
                  <td className="py-3 px-4 text-right">
                    <ChevronRight className="w-4 h-4 text-slate-400 inline-block" />
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-sm text-slate-500">
                    No employees match the current search or filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Mobile Card List */}
      <div className="md:hidden space-y-2.5">
        {filtered.map((emp) => (
          <button
            key={emp.id}
            type="button"
            onClick={() => {
              setSelectedEmpId(emp.id);
              setDrawerTab('profile');
            }}
            className="w-full text-left bg-white border border-slate-200 rounded-xl p-4 flex items-center justify-between gap-3 active:bg-slate-50 transition-colors"
          >
            <div className="flex items-center gap-3 min-w-0">
              <Avatar name={`${emp.firstName} ${emp.lastName}`} src={emp.avatarUrl} size="md" />
              <div className="min-w-0">
                <div className="text-sm font-semibold text-slate-900 truncate">
                  {emp.firstName} {emp.lastName}
                </div>
                <div className="text-xs text-slate-500 truncate mt-0.5">{emp.title}</div>
                <div className="text-xs text-slate-500 mt-1 flex items-center gap-1.5">
                  <span>{emp.department}</span>
                  <span aria-hidden="true">·</span>
                  <span className={`font-medium ${STATUS_STYLE[emp.status]}`}>{emp.status}</span>
                </div>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
          </button>
        ))}
        {filtered.length === 0 && (
          <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-sm text-slate-500">
            No employees match the current filters.
          </div>
        )}
      </div>

      {/* Employee Detail Slide-Over Drawer */}
      {selectedEmp && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div
            className="fixed inset-0 bg-slate-900/35 backdrop-blur-[1px]"
            onClick={() => setSelectedEmpId(null)}
          />
          <div className="relative w-full max-w-[520px] bg-white h-full shadow-2xl flex flex-col border-l border-slate-200">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
              <div className="text-xs font-mono text-slate-500">{selectedEmp.employeeCode}</div>
              <button
                type="button"
                onClick={() => setSelectedEmpId(null)}
                aria-label="Close profile"
                className="p-2 text-slate-500 hover:text-slate-900 rounded-lg min-w-[40px] min-h-[40px] flex items-center justify-center"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="px-6 py-5 border-b border-slate-100 flex items-start gap-4">
              <Avatar
                name={`${selectedEmp.firstName} ${selectedEmp.lastName}`}
                src={selectedEmp.avatarUrl}
                size="xl"
              />
              <div className="min-w-0 flex-1">
                <h2 className="font-display text-xl font-bold text-slate-900 truncate">
                  {selectedEmp.firstName} {selectedEmp.lastName}
                </h2>
                <p className="text-sm text-slate-600 mt-0.5">{selectedEmp.title}</p>
                <p className="text-xs text-slate-500 mt-1 flex flex-wrap items-center gap-1.5">
                  <span>{selectedEmp.department}</span>
                  <span aria-hidden="true">·</span>
                  <span className={`font-medium ${STATUS_STYLE[selectedEmp.status]}`}>{selectedEmp.status}</span>
                  <span aria-hidden="true">·</span>
                  <span>{selectedEmp.workMode}</span>
                </p>
              </div>
            </div>

            {/* Tabs */}
            <div className="px-6 border-b border-slate-200 flex items-center gap-5 overflow-x-auto">
              {(['profile', 'compensation', 'attendance', 'performance'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setDrawerTab(tab)}
                  className={`py-3 text-xs font-semibold capitalize border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                    drawerTab === tab
                      ? 'border-blue-700 text-blue-800'
                      : 'border-transparent text-slate-500 hover:text-slate-900'
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>

            <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
              {drawerTab === 'profile' && (
                <>
                  <dl className="divide-y divide-slate-100 text-sm">
                    <div className="py-2.5 flex justify-between gap-4">
                      <dt className="text-slate-500">Email</dt>
                      <dd className="text-slate-900 font-medium text-right truncate">{selectedEmp.email}</dd>
                    </div>
                    <div className="py-2.5 flex justify-between gap-4">
                      <dt className="text-slate-500">Location</dt>
                      <dd className="text-slate-900 text-right">{selectedEmp.location}</dd>
                    </div>
                    <div className="py-2.5 flex justify-between gap-4">
                      <dt className="text-slate-500">Employment type</dt>
                      <dd className="text-slate-900 text-right">{selectedEmp.employmentType}</dd>
                    </div>
                    <div className="py-2.5 flex justify-between gap-4">
                      <dt className="text-slate-500">Start date</dt>
                      <dd className="font-mono tabular-nums text-slate-900 text-right">{selectedEmp.startDate}</dd>
                    </div>
                    <div className="py-2.5 flex justify-between gap-4">
                      <dt className="text-slate-500">Access role</dt>
                      <dd className="text-slate-900 capitalize text-right">{selectedEmp.roleId}</dd>
                    </div>
                    <div className="py-2.5 flex justify-between gap-4">
                      <dt className="text-slate-500">Phone</dt>
                      <dd className="font-mono tabular-nums text-slate-900 text-right">
                        {canViewEmployeeSensitive(selectedEmp.id) ? selectedEmp.phone : 'Restricted'}
                      </dd>
                    </div>
                  </dl>

                  <div className="pt-2">
                    <h3 className="text-xs font-semibold text-slate-500 mb-2">Emergency contact</h3>
                    {canViewEmployeeSensitive(selectedEmp.id) ? (
                      <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5 text-sm">
                        <div className="font-medium text-slate-900">
                          {selectedEmp.emergencyContact.name}{' '}
                          <span className="text-slate-500 font-normal">
                            · {selectedEmp.emergencyContact.relation}
                          </span>
                        </div>
                        <div className="font-mono tabular-nums text-xs text-slate-600 mt-1">
                          {selectedEmp.emergencyContact.phone}
                        </div>
                      </div>
                    ) : (
                      <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5 text-xs text-slate-500 flex items-center gap-2">
                        <Lock className="w-3.5 h-3.5 shrink-0" />
                        <span>Hidden under your current role permissions.</span>
                      </div>
                    )}
                  </div>

                  <div className="pt-2">
                    <h3 className="text-xs font-semibold text-slate-500 mb-1.5">Core skills</h3>
                    <p className="text-sm text-slate-700 leading-relaxed">
                      {selectedEmp.skills.join(' · ')}
                    </p>
                  </div>
                </>
              )}

              {drawerTab === 'compensation' && (
                <>
                  {canViewEmployeeSensitive(selectedEmp.id) ? (
                    <dl className="divide-y divide-slate-100 text-sm">
                      <div className="py-3 flex justify-between gap-4">
                        <dt className="text-slate-500">Annual base salary</dt>
                        <dd className="font-mono tabular-nums font-semibold text-slate-900">
                          {formatCurrency(selectedEmp.annualSalary)}
                        </dd>
                      </div>
                      <div className="py-3 flex justify-between gap-4">
                        <dt className="text-slate-500">Monthly gross base</dt>
                        <dd className="font-mono tabular-nums text-slate-900">
                          {formatCurrency(Math.round(selectedEmp.annualSalary / 12))}
                        </dd>
                      </div>
                      <div className="py-3 flex justify-between gap-4">
                        <dt className="text-slate-500">Bonus target</dt>
                        <dd className="font-mono tabular-nums text-slate-900">{selectedEmp.bonusTargetPct}%</dd>
                      </div>
                      <div className="py-3 flex justify-between gap-4">
                        <dt className="text-slate-500">Tax withholding</dt>
                        <dd className="font-mono tabular-nums text-slate-900">{selectedEmp.taxRatePct}%</dd>
                      </div>
                      <div className="py-3 flex justify-between gap-4">
                        <dt className="text-slate-500">Monthly benefits</dt>
                        <dd className="font-mono tabular-nums text-slate-900">
                          {formatCurrency(selectedEmp.benefitsMonthly)}
                        </dd>
                      </div>
                      <div className="py-3 flex justify-between gap-4">
                        <dt className="text-slate-500">Pay schedule</dt>
                        <dd className="text-slate-900">{selectedEmp.payFrequency}</dd>
                      </div>
                      <div className="py-3 flex justify-between gap-4">
                        <dt className="text-slate-500">Direct deposit</dt>
                        <dd className="font-mono tabular-nums text-slate-900">
                          {selectedEmp.bankName} ···· {selectedEmp.bankLast4}
                        </dd>
                      </div>
                    </dl>
                  ) : (
                    <div className="py-12 text-center space-y-2">
                      <Lock className="w-6 h-6 text-slate-400 mx-auto" />
                      <div className="text-sm font-medium text-slate-800">Compensation restricted</div>
                      <p className="text-xs text-slate-500 max-w-xs mx-auto">
                        Only Super Admin, HR Manager, or the employee themselves can inspect salary and banking records.
                      </p>
                    </div>
                  )}
                </>
              )}

              {drawerTab === 'attendance' && (
                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-3">
                    <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg">
                      <div className="text-xs text-slate-500">Attendance rate</div>
                      <div className="font-mono tabular-nums text-xl font-semibold text-slate-900 mt-1">
                        {selectedEmp.attendanceRate.toFixed(1)}%
                      </div>
                    </div>
                    <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg">
                      <div className="text-xs text-slate-500">PTO balance</div>
                      <div className="font-mono tabular-nums text-xl font-semibold text-slate-900 mt-1">
                        {selectedEmp.ptoBalanceDays} / {selectedEmp.ptoTotalDays}d
                      </div>
                    </div>
                  </div>

                  <div>
                    <h3 className="text-xs font-semibold text-slate-500 mb-2">Recent logs</h3>
                    <div className="divide-y divide-slate-100 text-xs">
                      {selectedAttendance.map((rec) => (
                        <div key={rec.id} className="py-2.5 flex items-center justify-between gap-2">
                          <span className="font-mono tabular-nums text-slate-700">{rec.date}</span>
                          <span className="text-slate-600">
                            {formatTimeDisplay(rec.clockIn)} – {formatTimeDisplay(rec.clockOut)}
                          </span>
                          <span className="font-medium text-slate-900">{rec.status}</span>
                        </div>
                      ))}
                      {selectedAttendance.length === 0 && (
                        <p className="py-4 text-slate-500">No attendance logs recorded yet.</p>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {drawerTab === 'performance' && (
                <div className="space-y-5">
                  <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg flex items-center justify-between">
                    <div>
                      <div className="text-xs text-slate-500">Current rating</div>
                      <div className="text-xs text-slate-600 mt-0.5">Q4 2026 review cycle</div>
                    </div>
                    <div className="font-mono tabular-nums text-2xl font-bold text-slate-900">
                      {selectedEmp.performanceScore.toFixed(1)} <span className="text-sm font-normal text-slate-500">/ 5.0</span>
                    </div>
                  </div>

                  <div>
                    <h3 className="text-xs font-semibold text-slate-500 mb-2">Active goals</h3>
                    <div className="space-y-3">
                      {selectedEmp.goals.map((g) => (
                        <div key={g.id} className="space-y-1">
                          <div className="flex justify-between text-xs">
                            <span className="font-medium text-slate-800">{g.title}</span>
                            <span className="font-mono tabular-nums text-slate-600">{g.progress}%</span>
                          </div>
                          <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
                            <div
                              className="h-full bg-blue-700 rounded-full"
                              style={{ width: `${g.progress}%` }}
                            />
                          </div>
                        </div>
                      ))}
                      {selectedEmp.goals.length === 0 && (
                        <p className="text-xs text-slate-500">No goals recorded.</p>
                      )}
                    </div>
                  </div>

                  <div>
                    <h3 className="text-xs font-semibold text-slate-500 mb-2">Recent review notes</h3>
                    <div className="space-y-3">
                      {selectedReviews.map((r) => (
                        <div key={r.id} className="p-3.5 border border-slate-200 rounded-lg text-xs space-y-1.5">
                          <div className="flex justify-between font-medium text-slate-900">
                            <span>{r.quarter}</span>
                            <span className="font-mono tabular-nums">{r.overall.toFixed(1)} / 5.0</span>
                          </div>
                          <p className="text-slate-600 leading-relaxed">{r.summary}</p>
                        </div>
                      ))}
                      {selectedReviews.length === 0 && (
                        <p className="text-xs text-slate-500">No formal reviews submitted yet.</p>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Footer actions */}
            <div className="px-6 py-4 border-t border-slate-200 flex items-center justify-between gap-3 bg-slate-50/50">
              {can('employees.offboard') && selectedEmp.status !== 'Offboarded' && selectedEmp.id !== activeUser.id ? (
                confirmOffboardId === selectedEmp.id ? (
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-red-700 font-medium">Confirm?</span>
                    <button
                      type="button"
                      onClick={() => {
                        offboardEmployee(selectedEmp.id);
                        setConfirmOffboardId(null);
                      }}
                      className="px-3 py-1.5 text-xs font-medium bg-red-600 text-white rounded-lg hover:bg-red-700"
                    >
                      Yes, offboard
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmOffboardId(null)}
                      className="px-2 py-1.5 text-xs text-slate-600 hover:text-slate-900"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmOffboardId(selectedEmp.id)}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-red-600 hover:text-red-700"
                  >
                    <UserMinus className="w-3.5 h-3.5" />
                    <span>Offboard</span>
                  </button>
                )
              ) : (
                <div />
              )}

              {(can('employees.edit') || selectedEmp.id === activeUser.id) && (
                <button
                  type="button"
                  onClick={() => openEditModal(selectedEmp)}
                  className="px-4 py-2 text-xs font-medium bg-slate-900 text-white rounded-lg hover:bg-slate-800 transition-colors min-h-[38px]"
                >
                  Edit Profile
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Add / Edit Employee Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-[1px]"
            onClick={() => setShowModal(false)}
          />
          <form
            onSubmit={handleSave}
            className="relative bg-white border border-slate-200 rounded-xl shadow-2xl w-full max-w-[640px] max-h-[90vh] flex flex-col overflow-hidden"
          >
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h2 className="font-display text-lg font-bold text-slate-900">
                {editingId ? 'Edit employee record' : 'Onboard new employee'}
              </h2>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="p-2 text-slate-500 hover:text-slate-900 rounded-lg"
                aria-label="Close modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
              <label className="space-y-1">
                <span className="text-xs font-medium text-slate-600">First name *</span>
                <input
                  required
                  value={form.firstName}
                  onChange={(e) => setForm({ ...form, firstName: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700/20"
                />
              </label>
              <label className="space-y-1">
                <span className="text-xs font-medium text-slate-600">Last name *</span>
                <input
                  required
                  value={form.lastName}
                  onChange={(e) => setForm({ ...form, lastName: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700/20"
                />
              </label>
              <label className="space-y-1">
                <span className="text-xs font-medium text-slate-600">Work email *</span>
                <input
                  type="email"
                  required
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700/20"
                />
              </label>
              <label className="space-y-1">
                <span className="text-xs font-medium text-slate-600">Phone number</span>
                <input
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700/20"
                />
              </label>
              <label className="space-y-1 sm:col-span-2">
                <span className="text-xs font-medium text-slate-600">Job title *</span>
                <input
                  required
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700/20"
                />
              </label>

              {can('employees.edit') && (
                <>
                  <label className="space-y-1">
                    <span className="text-xs font-medium text-slate-600">Department</span>
                    <select
                      value={form.department}
                      onChange={(e) => setForm({ ...form, department: e.target.value as Department })}
                      className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white"
                    >
                      {DEPARTMENTS.map((d) => (
                        <option key={d} value={d}>
                          {d}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="space-y-1">
                    <span className="text-xs font-medium text-slate-600">System role</span>
                    <select
                      value={form.roleId}
                      onChange={(e) => setForm({ ...form, roleId: e.target.value as RoleId })}
                      className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white"
                    >
                      <option value="employee">Employee</option>
                      <option value="manager">Team Manager</option>
                      <option value="hr">HR Manager</option>
                      <option value="admin">Super Admin</option>
                    </select>
                  </label>
                  <label className="space-y-1">
                    <span className="text-xs font-medium text-slate-600">Status</span>
                    <select
                      value={form.status}
                      onChange={(e) => setForm({ ...form, status: e.target.value as EmploymentStatus })}
                      className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white"
                    >
                      <option value="Active">Active</option>
                      <option value="Remote">Remote</option>
                      <option value="On Leave">On Leave</option>
                      <option value="Offboarded">Offboarded</option>
                    </select>
                  </label>
                  <label className="space-y-1">
                    <span className="text-xs font-medium text-slate-600">Work mode</span>
                    <select
                      value={form.workMode}
                      onChange={(e) => setForm({ ...form, workMode: e.target.value as WorkMode })}
                      className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white"
                    >
                      <option value="Office">Office</option>
                      <option value="Remote">Remote</option>
                    </select>
                  </label>
                  <label className="space-y-1">
                    <span className="text-xs font-medium text-slate-600">Annual salary (USD)</span>
                    <input
                      type="number"
                      min={0}
                      value={form.annualSalary}
                      onChange={(e) => setForm({ ...form, annualSalary: e.target.value })}
                      className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono tabular-nums"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-xs font-medium text-slate-600">Bonus target (%)</span>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={form.bonusTargetPct}
                      onChange={(e) => setForm({ ...form, bonusTargetPct: e.target.value })}
                      className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono tabular-nums"
                    />
                  </label>
                </>
              )}

              <label className="space-y-1">
                <span className="text-xs font-medium text-slate-600">Office location</span>
                <input
                  value={form.location}
                  onChange={(e) => setForm({ ...form, location: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                />
              </label>
              <label className="space-y-1">
                <span className="text-xs font-medium text-slate-600">Start date</span>
                <input
                  type="date"
                  value={form.startDate}
                  onChange={(e) => setForm({ ...form, startDate: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono"
                />
              </label>
              <label className="space-y-1 sm:col-span-2">
                <span className="text-xs font-medium text-slate-600">Skills (comma separated)</span>
                <input
                  value={form.skills}
                  onChange={(e) => setForm({ ...form, skills: e.target.value })}
                  placeholder="TypeScript, Operations, Forecasting"
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                />
              </label>
              <label className="space-y-1">
                <span className="text-xs font-medium text-slate-600">Emergency contact name</span>
                <input
                  value={form.emergencyName}
                  onChange={(e) => setForm({ ...form, emergencyName: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                />
              </label>
              <label className="space-y-1">
                <span className="text-xs font-medium text-slate-600">Emergency contact phone</span>
                <input
                  value={form.emergencyPhone}
                  onChange={(e) => setForm({ ...form, emergencyPhone: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                />
              </label>
            </div>

            <div className="px-6 py-4 border-t border-slate-200 flex items-center justify-end gap-2 bg-slate-50/50">
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="px-4 py-2 text-xs font-medium text-slate-700 hover:text-slate-900"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2 text-xs font-medium bg-blue-700 hover:bg-blue-800 text-white rounded-lg transition-colors min-h-[40px]"
              >
                {editingId ? 'Save Changes' : 'Add Employee'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
