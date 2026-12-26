import React, { useState } from 'react';
import {
  LayoutGrid,
  Users,
  Clock,
  Wallet,
  TrendingUp,
  ShieldCheck,
  Menu,
  X,
  ChevronDown,
  RotateCcw,
} from 'lucide-react';
import { NavSection, RoleId } from '../types/office';
import { ROLE_DEFINITIONS } from '../data/seedData';
import { useOffice } from '../context/OfficeContext';
import { Avatar } from './Avatar';

interface LayoutProps {
  activeSection: NavSection;
  onNavigate: (section: NavSection) => void;
  primaryAction?: React.ReactNode;
  children: React.ReactNode;
}

const NAV_ITEMS: { id: NavSection; label: string; shortLabel: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'overview', label: 'Overview', shortLabel: 'Home', icon: LayoutGrid },
  { id: 'employees', label: 'Employees', shortLabel: 'People', icon: Users },
  { id: 'attendance', label: 'Attendance', shortLabel: 'Time', icon: Clock },
  { id: 'payroll', label: 'Payroll', shortLabel: 'Payroll', icon: Wallet },
  { id: 'performance', label: 'Performance', shortLabel: 'Perf', icon: TrendingUp },
  { id: 'access', label: 'Access Control', shortLabel: 'Access', icon: ShieldCheck },
];

const SECTION_TITLES: Record<NavSection, string> = {
  overview: 'Overview',
  employees: 'Employees',
  attendance: 'Attendance',
  payroll: 'Payroll',
  performance: 'Performance',
  access: 'Access Control',
};

export const Layout: React.FC<LayoutProps> = ({ activeSection, onNavigate, primaryAction, children }) => {
  const { state, activeUser, activeRoleDef, switchRole, resetDemoData } = useOffice();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [roleMenuOpen, setRoleMenuOpen] = useState(false);

  const handleSelectRole = (roleId: RoleId) => {
    switchRole(roleId);
    setRoleMenuOpen(false);
  };

  const handleNav = (section: NavSection) => {
    onNavigate(section);
    setMobileMenuOpen(false);
  };

  return (
    <div className="min-h-screen bg-[#F8F9FB] text-[#0F172A] flex flex-col lg:flex-row">
      {/* Desktop Sidebar */}
      <aside className="no-print hidden lg:flex lg:flex-col lg:w-[248px] lg:shrink-0 lg:fixed lg:inset-y-0 bg-white border-r border-slate-200 z-30">
        <div className="h-16 px-6 flex items-center border-b border-slate-100">
          <button
            type="button"
            onClick={() => handleNav('overview')}
            className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 rounded"
          >
            Cadence
          </button>
        </div>

        <nav aria-label="Primary navigation" className="flex-1 px-3 py-5 space-y-1 overflow-y-auto">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNav(item.id)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 ${
                  isActive
                    ? 'bg-blue-50 text-blue-800'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <Icon className={`w-[18px] h-[18px] shrink-0 ${isActive ? 'text-blue-700' : 'text-slate-400'}`} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Active Role & Account Switcher */}
        <div className="p-3 border-t border-slate-200 relative">
          {roleMenuOpen && (
            <div
              role="menu"
              className="absolute bottom-[calc(100%+6px)] left-3 right-3 bg-white border border-slate-200 rounded-lg shadow-lg p-1.5 z-40"
            >
              <div className="px-2.5 py-1.5 text-[11px] font-medium text-slate-500 border-b border-slate-100 mb-1">
                Switch active role view
              </div>
              {ROLE_DEFINITIONS.map((role) => {
                const selected = role.id === state.activeRole;
                return (
                  <button
                    key={role.id}
                    type="button"
                    role="menuitem"
                    onClick={() => handleSelectRole(role.id)}
                    className={`w-full text-left px-2.5 py-2 rounded-md text-xs transition-colors flex flex-col gap-0.5 ${
                      selected
                        ? 'bg-blue-50 text-blue-900'
                        : 'text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <span className="font-semibold flex items-center justify-between">
                      <span>{role.name}</span>
                      {selected && <span className="text-[11px] font-medium text-blue-700">Active</span>}
                    </span>
                    <span className="text-[11px] text-slate-500 leading-snug line-clamp-2">{role.description}</span>
                  </button>
                );
              })}
              <button
                type="button"
                onClick={() => {
                  resetDemoData();
                  setRoleMenuOpen(false);
                }}
                className="mt-1 pt-1.5 border-t border-slate-100 w-full flex items-center gap-2 px-2.5 py-1.5 text-xs text-slate-500 hover:text-slate-900 rounded-md hover:bg-slate-50 transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset sample data</span>
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={() => setRoleMenuOpen((o) => !o)}
            className="w-full flex items-center gap-3 p-2 rounded-lg hover:bg-slate-50 transition-colors text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700"
            aria-expanded={roleMenuOpen}
            aria-label="Switch user role"
          >
            <Avatar name={`${activeUser.firstName} ${activeUser.lastName}`} src={activeUser.avatarUrl} size="sm" />
            <div className="min-w-0 flex-1">
              <div className="text-sm font-semibold text-slate-900 truncate">
                {activeUser.firstName} {activeUser.lastName}
              </div>
              <div className="text-xs text-slate-500 truncate">
                {activeRoleDef.name}
              </div>
            </div>
            <ChevronDown className={`w-4 h-4 text-slate-400 shrink-0 transition-transform ${roleMenuOpen ? 'rotate-180' : ''}`} />
          </button>
        </div>
      </aside>

      {/* Mobile Compact Sticky Top Header (height 52px) */}
      <header className="no-print lg:hidden sticky top-0 z-30 h-[52px] px-4 bg-white border-b border-slate-200 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            className="p-2 -ml-2 text-slate-600 hover:text-slate-900 rounded-lg min-w-[40px] min-h-[40px] flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700"
            aria-label="Open menu"
          >
            <Menu className="w-5 h-5" />
          </button>
          <span className="font-display text-base font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
            Cadence
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            className="flex items-center gap-2 text-xs font-medium text-slate-600 hover:text-slate-900 whitespace-nowrap shrink-0 min-h-[40px] px-1"
          >
            <span>{activeRoleDef.shortLabel}</span>
            <Avatar name={`${activeUser.firstName} ${activeUser.lastName}`} src={activeUser.avatarUrl} size="xs" />
          </button>
        </div>
      </header>

      {/* Mobile Slide-Out Drawer */}
      {mobileMenuOpen && (
        <div className="no-print lg:hidden fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-[1px]"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative w-[290px] max-w-[85vw] bg-white h-full flex flex-col shadow-xl">
            <div className="h-14 px-4 border-b border-slate-200 flex items-center justify-between">
              <span className="font-display text-lg font-bold tracking-tight text-slate-900">Cadence</span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="p-2 text-slate-500 hover:text-slate-900 rounded-lg min-w-[44px] min-h-[44px] flex items-center justify-center"
                aria-label="Close menu"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="px-4 py-3 border-b border-slate-100 flex items-center gap-3">
              <Avatar name={`${activeUser.firstName} ${activeUser.lastName}`} src={activeUser.avatarUrl} size="md" />
              <div className="min-w-0">
                <div className="text-sm font-semibold text-slate-900 truncate">
                  {activeUser.firstName} {activeUser.lastName}
                </div>
                <div className="text-xs text-slate-500 truncate">
                  {activeUser.title} · {activeRoleDef.shortLabel}
                </div>
              </div>
            </div>

            <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive = activeSection === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNav(item.id)}
                    className={`w-full flex items-center gap-3 px-3 py-3 rounded-lg text-sm font-medium min-h-[44px] transition-colors ${
                      isActive ? 'bg-blue-50 text-blue-800' : 'text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <Icon className={`w-5 h-5 ${isActive ? 'text-blue-700' : 'text-slate-400'}`} />
                    <span>{item.label}</span>
                  </button>
                );
              })}

              <div className="pt-5 mt-5 border-t border-slate-200 px-1">
                <div className="text-xs font-medium text-slate-500 px-2 mb-2">Switch role view</div>
                <div className="space-y-1">
                  {ROLE_DEFINITIONS.map((role) => {
                    const selected = role.id === state.activeRole;
                    return (
                      <button
                        key={role.id}
                        type="button"
                        onClick={() => {
                          switchRole(role.id);
                          setMobileMenuOpen(false);
                        }}
                        className={`w-full text-left px-3 py-2.5 rounded-lg text-sm min-h-[44px] flex items-center justify-between transition-colors ${
                          selected ? 'bg-blue-50 text-blue-900 font-semibold' : 'text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        <span>{role.name}</span>
                        {selected && <span className="text-xs text-blue-700 font-medium">Active</span>}
                      </button>
                    );
                  })}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    resetDemoData();
                    setMobileMenuOpen(false);
                  }}
                  className="mt-3 w-full flex items-center gap-2 px-3 py-2.5 text-sm text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-50 min-h-[44px]"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>Reset sample data</span>
                </button>
              </div>
            </nav>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-[248px] flex flex-col min-w-0">
        {/* Desktop Top Header Bar */}
        <header className="no-print hidden lg:flex h-16 px-8 bg-white border-b border-slate-200 items-center justify-between gap-8 sticky top-0 z-20">
          <div className="flex items-center gap-2 text-sm min-w-0">
            <span className="text-slate-400">Workspace</span>
            <span className="text-slate-300" aria-hidden="true">/</span>
            <span className="font-semibold text-slate-900 whitespace-nowrap truncate">
              {SECTION_TITLES[activeSection]}
            </span>
          </div>

          <div className="flex items-center gap-4 shrink-0">
            <span className="text-xs text-slate-500 whitespace-nowrap shrink-0">
              Viewing as <strong className="font-semibold text-slate-800">{activeRoleDef.name}</strong>
            </span>
            {primaryAction}
          </div>
        </header>

        {/* Scrollable Content Viewport */}
        <main className="flex-1 px-4 py-5 pb-24 lg:px-8 lg:py-7 lg:pb-10 max-w-[1400px] w-full mx-auto min-w-0">
          {primaryAction && (
            <div className="no-print lg:hidden mb-4 flex items-center justify-between gap-3">
              <h1 className="font-display text-xl font-bold tracking-tight text-slate-900">
                {SECTION_TITLES[activeSection]}
              </h1>
              <div className="shrink-0">{primaryAction}</div>
            </div>
          )}
          {children}
        </main>
      </div>

      {/* Mobile Compact Bottom Tab Bar (height 58px; 52+58 = 110px <= 15% of 812px phone height) */}
      <nav
        aria-label="Mobile navigation"
        className="no-print lg:hidden fixed bottom-0 inset-x-0 h-[58px] bg-white border-t border-slate-200 flex items-center justify-around px-1 z-30"
      >
        {NAV_ITEMS.slice(0, 5).map((item) => {
          const Icon = item.icon;
          const isActive = activeSection === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleNav(item.id)}
              className={`flex-1 h-full flex flex-col items-center justify-center gap-0.5 min-w-[44px] transition-colors ${
                isActive ? 'text-blue-700' : 'text-slate-500'
              }`}
            >
              <Icon className="w-[19px] h-[19px]" />
              <span className="text-[10px] font-medium whitespace-nowrap">{item.shortLabel}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
};
