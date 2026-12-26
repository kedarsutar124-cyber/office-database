import React, { useMemo, useState } from 'react';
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
import { Download, FileText, CheckCircle2, Lock, Printer, X } from 'lucide-react';
import {
  DEPARTMENTS,
  downloadCsv,
  formatCurrency,
  formatCurrencyExact,
} from '../data/seedData';
import { useOffice } from '../context/OfficeContext';
import { Avatar } from './Avatar';

export const PayrollView: React.FC = () => {
  const {
    state,
    activeUser,
    can,
    updatePayrollItem,
    updatePayrollCycleStatus,
    notify,
  } = useOffice();

  const [selectedCycleId, setSelectedCycleId] = useState<string>(state.payrollCycles[0]?.id ?? '');
  const [payslipEmpId, setPayslipEmpId] = useState<string | null>(null);
  const [confirmDisburse, setConfirmDisburse] = useState(false);

  const cycle = useMemo(
    () => state.payrollCycles.find((c) => c.id === selectedCycleId) ?? state.payrollCycles[0],
    [state.payrollCycles, selectedCycleId]
  );

  const canViewAllPayroll = can('payroll.viewAll');
  const canEditPayroll = can('payroll.edit') && cycle?.status !== 'Disbursed';
  const canDisburse = can('payroll.disburse') && cycle?.status !== 'Disbursed';

  // Monthly trend series (oldest -> newest)
  const monthlyTrend = useMemo(() => {
    return [...state.payrollCycles].reverse().map((c) => {
      const gross = c.items.reduce((s, i) => s + i.baseMonthly + i.overtimePay + i.bonus, 0);
      const net = c.items.reduce((s, i) => s + i.netPay, 0);
      return {
        month: c.label.split(' ')[0].slice(0, 3),
        gross,
        net,
      };
    });
  }, [state.payrollCycles]);

  const deptCostData = useMemo(() => {
    if (!cycle) return [];
    return DEPARTMENTS.map((dept) => {
      const total = cycle.items.reduce((acc, item) => {
        const emp = state.employees.find((e) => e.id === item.employeeId);
        if (!emp || emp.department !== dept) return acc;
        return acc + item.baseMonthly + item.overtimePay + item.bonus;
      }, 0);
      return { dept: dept === 'People & Finance' ? 'People' : dept, cost: total };
    });
  }, [cycle, state.employees]);

  const totals = useMemo(() => {
    if (!cycle) return { gross: 0, tax: 0, benefits: 0, net: 0, bonus: 0 };
    return cycle.items.reduce(
      (acc, i) => ({
        gross: acc.gross + i.baseMonthly + i.overtimePay + i.bonus,
        tax: acc.tax + i.taxDeduction,
        benefits: acc.benefits + i.benefitsDeduction,
        bonus: acc.bonus + i.bonus + i.overtimePay,
        net: acc.net + i.netPay,
      }),
      { gross: 0, tax: 0, benefits: 0, net: 0, bonus: 0 }
    );
  }, [cycle]);

  const payslipData = useMemo(() => {
    if (!payslipEmpId || !cycle) return null;
    const emp = state.employees.find((e) => e.id === payslipEmpId);
    const item = cycle.items.find((i) => i.employeeId === payslipEmpId);
    if (!emp || !item) return null;
    return { emp, item };
  }, [payslipEmpId, cycle, state.employees]);

  const handleExportCsv = () => {
    if (!cycle) return;
    const headers = [
      'Employee Code',
      'Name',
      'Department',
      'Base Monthly',
      'Overtime',
      'Bonus',
      'Tax Withheld',
      'Benefits',
      'Other Deduction',
      'Net Pay',
    ];
    const rows = cycle.items.map((item) => {
      const emp = state.employees.find((e) => e.id === item.employeeId);
      return [
        emp?.employeeCode ?? item.employeeId,
        emp ? `${emp.firstName} ${emp.lastName}` : item.employeeId,
        emp?.department ?? '—',
        item.baseMonthly,
        item.overtimePay,
        item.bonus,
        item.taxDeduction,
        item.benefitsDeduction,
        item.otherDeduction,
        item.netPay,
      ];
    });
    downloadCsv(`cadence-payroll-${cycle.monthKey}.csv`, headers, rows);
    notify(`Exported ${cycle.label} payroll ledger.`);
  };

  // Self-service view for roles without company-wide payroll permission
  if (!canViewAllPayroll) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
            My Payslips
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Personal compensation statements · Company-wide payroll restricted to HR & Admin
          </p>
        </div>

        <section className="bg-white border border-slate-200 rounded-xl p-5 flex items-center gap-3 text-xs text-slate-600">
          <Lock className="w-4 h-4 text-slate-400 shrink-0" />
          <span>
            You are viewing only your personal pay statements ({activeUser.firstName} {activeUser.lastName}).
          </span>
        </section>

        <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-[12px] font-medium text-slate-500">
                  <th className="py-3 px-4">Pay period</th>
                  <th className="py-3 px-4">Pay date</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Gross</th>
                  <th className="py-3 px-4 text-right">Deductions</th>
                  <th className="py-3 px-4 text-right">Net pay</th>
                  <th className="py-3 px-4 text-right">Statement</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {state.payrollCycles.map((c) => {
                  const mine = c.items.find((i) => i.employeeId === activeUser.id);
                  if (!mine) return null;
                  const gross = mine.baseMonthly + mine.overtimePay + mine.bonus;
                  const deductions = mine.taxDeduction + mine.benefitsDeduction + mine.otherDeduction;
                  return (
                    <tr key={c.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3.5 px-4 font-medium text-slate-900 whitespace-nowrap">{c.label}</td>
                      <td className="py-3.5 px-4 font-mono tabular-nums text-xs text-slate-600 whitespace-nowrap">
                        {c.payDate}
                      </td>
                      <td
                        className={`py-3.5 px-4 text-xs font-medium whitespace-nowrap ${
                          c.status === 'Disbursed' ? 'text-emerald-700' : 'text-amber-700'
                        }`}
                      >
                        {c.status}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums text-xs text-slate-800 whitespace-nowrap">
                        {formatCurrencyExact(gross)}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums text-xs text-slate-600 whitespace-nowrap">
                        -{formatCurrencyExact(deductions)}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums font-semibold text-slate-900 whitespace-nowrap">
                        {formatCurrencyExact(mine.netPay)}
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedCycleId(c.id);
                            setPayslipEmpId(activeUser.id);
                          }}
                          className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-700 hover:text-blue-800 whitespace-nowrap"
                        >
                          <FileText className="w-3.5 h-3.5" />
                          <span>View</span>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        {payslipData && cycle && (
          <PayslipModal
            cycleLabel={cycle.label}
            payDate={cycle.payDate}
            status={cycle.status}
            emp={payslipData.emp}
            item={payslipData.item}
            onClose={() => setPayslipEmpId(null)}
          />
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
            Payroll Management
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            {cycle?.label} · Pay date {cycle?.payDate} ·{' '}
            <span
              className={`font-medium ${
                cycle?.status === 'Disbursed' ? 'text-emerald-700' : 'text-amber-700'
              }`}
            >
              {cycle?.status}
            </span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <select
            value={selectedCycleId}
            onChange={(e) => {
              setSelectedCycleId(e.target.value);
              setConfirmDisburse(false);
            }}
            aria-label="Select payroll cycle"
            className="px-3 py-2 text-xs font-medium bg-white border border-slate-200 rounded-lg text-slate-700 min-h-[40px]"
          >
            {state.payrollCycles.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label} ({c.status})
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 min-h-[40px] whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </button>

          {canDisburse && cycle && (
            confirmDisburse ? (
              <div className="inline-flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    updatePayrollCycleStatus(cycle.id, 'Disbursed');
                    setConfirmDisburse(false);
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg min-h-[40px] whitespace-nowrap"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Confirm Disbursement</span>
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDisburse(false)}
                  className="px-2.5 py-2 text-xs text-slate-600 hover:text-slate-900"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmDisburse(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-blue-700 hover:bg-blue-800 text-white rounded-lg min-h-[40px] whitespace-nowrap"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Approve &amp; Disburse</span>
              </button>
            )
          )}
        </div>
      </div>

      {/* KPI Summary Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 bg-white border border-slate-200 rounded-xl divide-y lg:divide-y-0 lg:divide-x divide-slate-200 overflow-hidden">
        <div className="p-5">
          <div className="text-xs text-slate-500">Gross payroll</div>
          <div className="font-mono tabular-nums text-2xl font-semibold text-slate-900 mt-1">
            {formatCurrency(totals.gross)}
          </div>
          <div className="text-xs text-slate-500 mt-1 tabular-nums">{cycle?.items.length ?? 0} employees</div>
        </div>
        <div className="p-5 border-l border-slate-200 lg:border-l-0">
          <div className="text-xs text-slate-500">Net disbursement</div>
          <div className="font-mono tabular-nums text-2xl font-semibold text-slate-900 mt-1">
            {formatCurrency(totals.net)}
          </div>
          <div className="text-xs text-slate-500 mt-1">Direct deposit total</div>
        </div>
        <div className="p-5">
          <div className="text-xs text-slate-500">Taxes &amp; benefits</div>
          <div className="font-mono tabular-nums text-2xl font-semibold text-slate-900 mt-1">
            {formatCurrency(totals.tax + totals.benefits)}
          </div>
          <div className="text-xs text-slate-500 mt-1">
            Tax {formatCurrency(totals.tax)}
          </div>
        </div>
        <div className="p-5 border-l border-slate-200 lg:border-l-0">
          <div className="text-xs text-slate-500">Bonuses &amp; overtime</div>
          <div className="font-mono tabular-nums text-2xl font-semibold text-slate-900 mt-1">
            {formatCurrency(totals.bonus)}
          </div>
          <div className="text-xs text-slate-500 mt-1">
            {canEditPayroll ? 'Editable in Draft mode' : 'Locked cycle'}
          </div>
        </div>
      </section>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5 min-w-0">
          <h2 className="font-display text-base font-semibold text-slate-900">6-month payroll trend</h2>
          <p className="text-xs text-slate-500 mt-0.5 mb-4">Gross vs. net disbursements</p>
          <div className="h-[220px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={monthlyTrend} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="grossFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#0F172A" stopOpacity={0.12} />
                    <stop offset="95%" stopColor="#0F172A" stopOpacity={0.01} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                <YAxis
                  tick={{ fontSize: 11, fill: '#64748B' }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => `$${Math.round(v / 1000)}k`}
                />
                <Tooltip
                  formatter={(v) => formatCurrency(Number(v ?? 0))}
                  contentStyle={{ backgroundColor: '#fff', borderColor: '#E2E8F0', borderRadius: '8px', fontSize: '12px' }}
                />
                <Area type="monotone" dataKey="gross" name="Gross" stroke="#0F172A" strokeWidth={2} fill="url(#grossFill)" />
                <Area type="monotone" dataKey="net" name="Net" stroke="#1D4ED8" strokeWidth={2} fill="none" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 min-w-0">
          <h2 className="font-display text-base font-semibold text-slate-900">Cost by department</h2>
          <p className="text-xs text-slate-500 mt-0.5 mb-4">{cycle?.label} gross compensation</p>
          <div className="h-[220px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={deptCostData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="dept" tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                <YAxis
                  tick={{ fontSize: 11, fill: '#64748B' }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => `$${Math.round(v / 1000)}k`}
                />
                <Tooltip
                  formatter={(v) => formatCurrency(Number(v ?? 0))}
                  contentStyle={{ backgroundColor: '#fff', borderColor: '#E2E8F0', borderRadius: '8px', fontSize: '12px' }}
                />
                <Bar dataKey="cost" name="Department Gross" fill="#1D4ED8" radius={[4, 4, 0, 0]} maxBarSize={36} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      {/* Payroll Ledger Table */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900">Payroll ledger</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {canEditPayroll
                ? 'Edit overtime or bonus amounts inline; taxes recalculate automatically.'
                : cycle?.status === 'Disbursed'
                ? `Approved by ${cycle.approvedBy ?? 'Admin'} · Read-only record`
                : 'Read-only access under your current role'}
            </p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-[12px] font-medium text-slate-500">
                <th className="py-3 px-4">Employee</th>
                <th className="py-3 px-4 text-right">Base</th>
                <th className="py-3 px-4 text-right">Overtime</th>
                <th className="py-3 px-4 text-right">Bonus</th>
                <th className="py-3 px-4 text-right">Tax</th>
                <th className="py-3 px-4 text-right">Benefits</th>
                <th className="py-3 px-4 text-right">Net pay</th>
                <th className="py-3 px-4 text-right">Payslip</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {cycle?.items.map((item) => {
                const emp = state.employees.find((e) => e.id === item.employeeId);
                if (!emp) return null;
                return (
                  <tr key={item.employeeId} className="hover:bg-slate-50/70 transition-colors">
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
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-xs text-slate-800 whitespace-nowrap">
                      {formatCurrency(item.baseMonthly)}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      {canEditPayroll ? (
                        <input
                          type="number"
                          min={0}
                          step={50}
                          value={item.overtimePay}
                          aria-label={`Overtime for ${emp.firstName}`}
                          onChange={(e) =>
                            updatePayrollItem(cycle.id, emp.id, {
                              overtimePay: Math.max(0, Number(e.target.value) || 0),
                            })
                          }
                          className="w-20 px-2 py-1 text-right font-mono tabular-nums text-xs border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-700/20"
                        />
                      ) : (
                        <span className="font-mono tabular-nums text-xs text-slate-600">
                          {formatCurrency(item.overtimePay)}
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      {canEditPayroll ? (
                        <input
                          type="number"
                          min={0}
                          step={100}
                          value={item.bonus}
                          aria-label={`Bonus for ${emp.firstName}`}
                          onChange={(e) =>
                            updatePayrollItem(cycle.id, emp.id, {
                              bonus: Math.max(0, Number(e.target.value) || 0),
                            })
                          }
                          className="w-24 px-2 py-1 text-right font-mono tabular-nums text-xs border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-700/20"
                        />
                      ) : (
                        <span className="font-mono tabular-nums text-xs text-slate-600">
                          {formatCurrency(item.bonus)}
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-xs text-slate-600 whitespace-nowrap">
                      -{formatCurrency(item.taxDeduction)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-xs text-slate-600 whitespace-nowrap">
                      -{formatCurrency(item.benefitsDeduction)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-xs font-semibold text-slate-900 whitespace-nowrap">
                      {formatCurrency(item.netPay)}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => setPayslipEmpId(emp.id)}
                        className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:text-blue-800 whitespace-nowrap"
                      >
                        <FileText className="w-3.5 h-3.5" />
                        <span>Slip</span>
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {payslipData && cycle && (
        <PayslipModal
          cycleLabel={cycle.label}
          payDate={cycle.payDate}
          status={cycle.status}
          emp={payslipData.emp}
          item={payslipData.item}
          onClose={() => setPayslipEmpId(null)}
        />
      )}
    </div>
  );
};

interface PayslipModalProps {
  cycleLabel: string;
  payDate: string;
  status: string;
  emp: {
    firstName: string;
    lastName: string;
    employeeCode: string;
    title: string;
    department: string;
    bankName: string;
    bankLast4: string;
  };
  item: {
    baseMonthly: number;
    overtimePay: number;
    bonus: number;
    taxDeduction: number;
    benefitsDeduction: number;
    otherDeduction: number;
    netPay: number;
  };
  onClose: () => void;
}

const PayslipModal: React.FC<PayslipModalProps> = ({ cycleLabel, payDate, status, emp, item, onClose }) => {
  const gross = item.baseMonthly + item.overtimePay + item.bonus;
  const totalDed = item.taxDeduction + item.benefitsDeduction + item.otherDeduction;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="no-print fixed inset-0 bg-slate-900/40 backdrop-blur-[1px]" onClick={onClose} />
      <div className="print-only-panel relative bg-white border border-slate-200 rounded-xl shadow-2xl w-full max-w-[560px] p-6 sm:p-8 space-y-6">
        <div className="flex items-start justify-between border-b border-slate-200 pb-4">
          <div>
            <div className="font-display text-lg font-bold tracking-tight text-slate-900">Cadence</div>
            <div className="text-xs text-slate-500 mt-0.5">Earnings Statement · {cycleLabel}</div>
          </div>
          <div className="no-print flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-lg"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close payslip"
              className="p-1.5 text-slate-500 hover:text-slate-900"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4 text-xs">
          <div>
            <div className="text-slate-500">Employee</div>
            <div className="font-semibold text-slate-900 text-sm mt-0.5">
              {emp.firstName} {emp.lastName}
            </div>
            <div className="text-slate-600">
              {emp.title} · {emp.employeeCode}
            </div>
          </div>
          <div className="text-right">
            <div className="text-slate-500">Pay date · Status</div>
            <div className="font-mono tabular-nums font-medium text-slate-900 mt-0.5">{payDate}</div>
            <div className="text-slate-600">{status} · {emp.bankName} ···· {emp.bankLast4}</div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 text-sm">
          <div>
            <h4 className="text-xs font-semibold text-slate-500 border-b border-slate-200 pb-2 mb-2">Earnings</h4>
            <div className="space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-600">Base salary</span>
                <span className="font-mono tabular-nums text-slate-900">{formatCurrencyExact(item.baseMonthly)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600">Overtime pay</span>
                <span className="font-mono tabular-nums text-slate-900">{formatCurrencyExact(item.overtimePay)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600">Performance bonus</span>
                <span className="font-mono tabular-nums text-slate-900">{formatCurrencyExact(item.bonus)}</span>
              </div>
              <div className="flex justify-between font-semibold pt-2 border-t border-slate-100">
                <span>Total gross</span>
                <span className="font-mono tabular-nums">{formatCurrencyExact(gross)}</span>
              </div>
            </div>
          </div>

          <div>
            <h4 className="text-xs font-semibold text-slate-500 border-b border-slate-200 pb-2 mb-2">Deductions</h4>
            <div className="space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-600">Income tax withheld</span>
                <span className="font-mono tabular-nums text-slate-900">{formatCurrencyExact(item.taxDeduction)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600">Health &amp; benefits</span>
                <span className="font-mono tabular-nums text-slate-900">{formatCurrencyExact(item.benefitsDeduction)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600">Other deductions</span>
                <span className="font-mono tabular-nums text-slate-900">{formatCurrencyExact(item.otherDeduction)}</span>
              </div>
              <div className="flex justify-between font-semibold pt-2 border-t border-slate-100">
                <span>Total deductions</span>
                <span className="font-mono tabular-nums">{formatCurrencyExact(totalDed)}</span>
              </div>
            </div>
          </div>
        </div>

        <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 flex items-center justify-between">
          <div>
            <div className="text-xs text-slate-500">Net pay deposited</div>
            <div className="text-xs text-slate-500 mt-0.5">{emp.department}</div>
          </div>
          <div className="font-mono tabular-nums text-2xl font-bold text-slate-900">
            {formatCurrencyExact(item.netPay)}
          </div>
        </div>
      </div>
    </div>
  );
};
