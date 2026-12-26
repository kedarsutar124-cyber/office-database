import React, { useState } from 'react';
import { Plus, X } from 'lucide-react';
import { NavSection } from './types/office';
import { OfficeProvider, useOffice } from './context/OfficeContext';
import { Layout } from './components/Layout';
import { OverviewView } from './components/OverviewView';
import { EmployeesView } from './components/EmployeesView';
import { AttendanceView } from './components/AttendanceView';
import { PayrollView } from './components/PayrollView';
import { PerformanceView } from './components/PerformanceView';
import { AccessControlView } from './components/AccessControlView';

function OfficeWorkspace() {
  const { can, toast, dismissToast } = useOffice();
  const [section, setSection] = useState<NavSection>('overview');
  const [addEmployeeSignal, setAddEmployeeSignal] = useState(0);

  const primaryAction =
    section === 'employees' || (section === 'overview' && can('employees.create')) ? (
      can('employees.create') ? (
        <button
          type="button"
          onClick={() => {
            setSection('employees');
            setAddEmployeeSignal((n) => n + 1);
          }}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap shrink-0 min-h-[38px]"
        >
          <Plus className="w-4 h-4" />
          <span>Add Employee</span>
        </button>
      ) : null
    ) : null;

  return (
    <>
      <Layout activeSection={section} onNavigate={setSection} primaryAction={primaryAction}>
        {section === 'overview' && <OverviewView onNavigate={setSection} />}
        {section === 'employees' && <EmployeesView openAddSignal={addEmployeeSignal} />}
        {section === 'attendance' && <AttendanceView />}
        {section === 'payroll' && <PayrollView />}
        {section === 'performance' && <PerformanceView />}
        {section === 'access' && <AccessControlView />}
      </Layout>

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="no-print fixed bottom-[72px] lg:bottom-6 right-4 lg:right-6 z-50 max-w-sm bg-slate-900 text-white text-xs font-medium px-4 py-3 rounded-lg shadow-lg flex items-center gap-3"
        >
          <span>{toast.text}</span>
          <button
            type="button"
            onClick={dismissToast}
            aria-label="Dismiss notification"
            className="text-slate-400 hover:text-white shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </>
  );
}

export default function App() {
  return (
    <OfficeProvider>
      <OfficeWorkspace />
    </OfficeProvider>
  );
}
