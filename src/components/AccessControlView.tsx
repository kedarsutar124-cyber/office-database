import React, { useMemo, useState } from 'react';
import { Check, Lock, Search } from 'lucide-react';
import { PERMISSION_CATALOG, ROLE_DEFINITIONS } from '../data/seedData';
import { RoleId } from '../types/office';
import { useOffice } from '../context/OfficeContext';

export const AccessControlView: React.FC = () => {
  const { state, can, switchRole, toggleRolePermission } = useOffice();
  const [auditQuery, setAuditQuery] = useState('');

  const canManage = can('access.manage');

  const groupedPermissions = useMemo(() => {
    const groups: Record<string, typeof PERMISSION_CATALOG> = {};
    PERMISSION_CATALOG.forEach((p) => {
      if (!groups[p.module]) groups[p.module] = [];
      groups[p.module].push(p);
    });
    return Object.entries(groups);
  }, []);

  const filteredAudit = useMemo(() => {
    const q = auditQuery.trim().toLowerCase();
    if (!q) return state.auditLog;
    return state.auditLog.filter(
      (a) =>
        a.actorName.toLowerCase().includes(q) ||
        a.action.toLowerCase().includes(q) ||
        a.detail.toLowerCase().includes(q) ||
        a.module.toLowerCase().includes(q)
    );
  }, [state.auditLog, auditQuery]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
          Role-Based Access Control
        </h1>
        <p className="text-sm text-slate-500 mt-1">
          Switch between personas to preview scoped visibility, or toggle module permissions live
        </p>
      </div>

      {/* Role Personas */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {ROLE_DEFINITIONS.map((role) => {
          const isCurrent = state.activeRole === role.id;
          const permCount = state.permissions[role.id]?.length ?? 0;
          const memberCount = state.employees.filter((e) => e.roleId === role.id && e.status !== 'Offboarded').length;
          return (
            <button
              key={role.id}
              type="button"
              onClick={() => switchRole(role.id)}
              className={`text-left p-5 rounded-xl border transition-colors flex flex-col justify-between gap-4 ${
                isCurrent
                  ? 'bg-blue-50/70 border-blue-700'
                  : 'bg-white border-slate-200 hover:border-slate-300'
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-display text-base font-semibold text-slate-900">{role.name}</span>
                  <span className={`text-xs font-medium ${isCurrent ? 'text-blue-700' : 'text-slate-400'}`}>
                    {isCurrent ? 'Active' : 'Preview'}
                  </span>
                </div>
                <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">{role.description}</p>
              </div>
              <div className="text-xs text-slate-500 tabular-nums pt-2 border-t border-slate-200/70 flex items-center justify-between">
                <span>{permCount} permissions</span>
                <span>{memberCount} users</span>
              </div>
            </button>
          );
        })}
      </section>

      {/* Permission Matrix */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900">Permission matrix</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Changes take effect immediately across every screen in the workspace
            </p>
          </div>
          {!canManage && (
            <span className="inline-flex items-center gap-1.5 text-xs text-slate-500">
              <Lock className="w-3.5 h-3.5" />
              <span>Read-only · Switch to Super Admin to edit</span>
            </span>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-[12px] font-medium text-slate-500">
                <th className="py-3 px-4 min-w-[240px]">Capability</th>
                {ROLE_DEFINITIONS.map((role) => (
                  <th key={role.id} className="py-3 px-4 text-center whitespace-nowrap">
                    {role.shortLabel}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {groupedPermissions.map(([moduleName, perms]) => (
                <React.Fragment key={moduleName}>
                  <tr className="bg-slate-50/40">
                    <td
                      colSpan={5}
                      className="py-2 px-4 text-xs font-semibold text-slate-500 border-t border-slate-200/70"
                    >
                      {moduleName}
                    </td>
                  </tr>
                  {perms.map((perm) => (
                    <tr key={perm.key} className="hover:bg-slate-50/60">
                      <td className="py-3 px-4">
                        <div className="text-sm font-medium text-slate-900">{perm.label}</div>
                        <div className="text-xs text-slate-500 mt-0.5">{perm.description}</div>
                      </td>
                      {ROLE_DEFINITIONS.map((role) => {
                        const granted = state.permissions[role.id as RoleId]?.includes(perm.key) ?? false;
                        const locked = !canManage || (role.id === 'admin' && perm.key === 'access.manage');
                        return (
                          <td key={role.id} className="py-3 px-4 text-center">
                            <button
                              type="button"
                              disabled={locked}
                              onClick={() => toggleRolePermission(role.id, perm.key)}
                              aria-label={`${granted ? 'Revoke' : 'Grant'} ${perm.label} for ${role.name}`}
                              className={`mx-auto w-8 h-8 rounded-lg inline-flex items-center justify-center border transition-colors ${
                                granted
                                  ? 'bg-blue-700 border-blue-700 text-white'
                                  : 'bg-white border-slate-300 text-transparent hover:border-slate-400'
                              } ${locked ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer'}`}
                            >
                              <Check className="w-4 h-4" />
                            </button>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </React.Fragment>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Activity Audit Log */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900">Activity audit log</h2>
            <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
              {filteredAudit.length} recorded workspace events
            </p>
          </div>
          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={auditQuery}
              onChange={(e) => setAuditQuery(e.target.value)}
              placeholder="Filter audit events..."
              className="w-full pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700/20"
            />
          </div>
        </div>

        <div className="divide-y divide-slate-100 max-h-[380px] overflow-y-auto">
          {filteredAudit.map((entry) => {
            const dt = new Date(entry.timestamp);
            return (
              <div key={entry.id} className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                <div className="min-w-0">
                  <div className="text-sm font-medium text-slate-900">
                    {entry.action}
                    <span className="text-slate-400 font-normal"> · {entry.module}</span>
                  </div>
                  <div className="text-slate-600 mt-0.5">{entry.detail}</div>
                </div>
                <div className="sm:text-right shrink-0 text-slate-500 tabular-nums">
                  <div className="font-medium text-slate-700">
                    {entry.actorName} ({entry.actorRole})
                  </div>
                  <div className="font-mono text-[11px]">
                    {dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} ·{' '}
                    {dt.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}
                  </div>
                </div>
              </div>
            );
          })}
          {filteredAudit.length === 0 && (
            <div className="py-10 text-center text-sm text-slate-500">No matching audit entries.</div>
          )}
        </div>
      </section>
    </div>
  );
};
