'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Activity, KeyRound, Plus, ShieldCheck, Users } from 'lucide-react';
import type { SessionUser } from '@/lib/b2b-portal/auth';
import { PortalShell } from '@/components/portal/PortalShell';

interface TeamMember {
  id: string;
  email: string;
  fullName: string;
  role: string;
  phone: string | null;
  isActive: boolean;
  lastLoginAt: string | null;
  agency: { code: string; name: string } | null;
  _count: { assignedStudents: number; submittedApplications: number };
}

interface LogEntry {
  id: string;
  actorName: string;
  actorRole: string;
  action: string;
  entityType: string;
  summary: string;
  createdAt: string;
}

export function PortalTeamClient({
  user,
  initialTab,
  initialLogScope,
  highlightAddUser = false,
}: {
  user: SessionUser;
  initialTab?: string;
  initialLogScope?: string;
  highlightAddUser?: boolean;
}) {
  const canManage = user.role !== 'AGENCY_COUNSELOR';
  const resolvedTab: 'members' | 'roles' | 'logs' =
    initialTab === 'roles' ? 'roles' : initialTab === 'logs' ? 'logs' : 'members';
  const [tab, setTab] = useState<'members' | 'roles' | 'logs'>(resolvedTab);
  const [logScope, setLogScope] = useState<'all' | 'mine' | 'staff'>(
    initialLogScope === 'mine' ? 'mine' : initialLogScope === 'staff' ? 'staff' : 'all'
  );
  const [members, setMembers] = useState<TeamMember[]>([]);
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [hideCommissions, setHideCommissions] = useState(false);
  const [maxCounselors, setMaxCounselors] = useState(3);

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [role, setRole] = useState<'AGENCY_COUNSELOR' | 'AGENCY_ADMIN'>('AGENCY_COUNSELOR');
  const [tempCred, setTempCred] = useState<{ email: string; password: string } | null>(null);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    const [tRes, lRes] = await Promise.all([
      fetch('/api/portal/team'),
      fetch('/api/portal/activity'),
    ]);
    if (tRes.ok) {
      const d = await tRes.json();
      setMembers(d.members || []);
      if (d.agency) {
        setHideCommissions(Boolean(d.agency.counselorHideCommissions));
        setMaxCounselors(d.agency.maxCounselors || 3);
      }
    }
    if (lRes.ok) {
      const d = await lRes.json();
      setLogs(d.logs || []);
    }
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([fetch('/api/portal/team'), fetch('/api/portal/activity')])
      .then(async ([tRes, lRes]) => {
        if (!active) return;
        if (tRes.ok) {
          const d = await tRes.json();
          if (!active) return;
          setMembers(d.members || []);
          if (d.agency) {
            setHideCommissions(Boolean(d.agency.counselorHideCommissions));
            setMaxCounselors(d.agency.maxCounselors || 3);
          }
        }
        if (lRes.ok) {
          const d = await lRes.json();
          if (active) setLogs(d.logs || []);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const inviteMember = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setTempCred(null);
    const res = await fetch('/api/portal/team', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ fullName, email, phone, role }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || 'Could not add team member');
      return;
    }
    setTempCred({ email: data.member.email, password: data.temporaryPassword });
    setFullName('');
    setEmail('');
    setPhone('');
    await load();
  };

  const toggleHideCommissions = async (next: boolean) => {
    setHideCommissions(next);
    await fetch('/api/portal/team', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ counselorHideCommissions: next }),
    });
  };

  const toggleUserActive = async (id: string, isActive: boolean) => {
    await fetch('/api/portal/team', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ toggleUserId: id, isActive }),
    });
    await load();
  };

  return (
    <PortalShell user={user}>
      <div className="space-y-6">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-brand-950">
            Team Counselors, Roles &amp; Activity Logs
          </h1>
          <p className="mt-0.5 text-xs text-ink-soft">
            Add agency branch counselors, control commission visibility, and review audit logs.
          </p>
        </div>

        <div className="inline-flex flex-wrap rounded-lg border border-rule bg-white p-1">
          <button
            type="button"
            onClick={() => setTab('members')}
            className={`inline-flex items-center gap-1.5 rounded-md px-4 py-2 text-xs font-bold ${
              tab === 'members' ? 'bg-[var(--ap-brand)] text-white' : 'text-ink-soft'
            }`}
          >
            <Users className="h-3.5 w-3.5" /> User Accounts ({members.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('roles')}
            className={`inline-flex items-center gap-1.5 rounded-md px-4 py-2 text-xs font-bold ${
              tab === 'roles' ? 'bg-[var(--ap-brand)] text-white' : 'text-ink-soft'
            }`}
          >
            <ShieldCheck className="h-3.5 w-3.5" /> Role &amp; Permission
          </button>
          <button
            type="button"
            onClick={() => setTab('logs')}
            className={`inline-flex items-center gap-1.5 rounded-md px-4 py-2 text-xs font-bold ${
              tab === 'logs' ? 'bg-[var(--ap-brand)] text-white' : 'text-ink-soft'
            }`}
          >
            <Activity className="h-3.5 w-3.5" /> Activity Logs ({logs.length})
          </button>
        </div>

        {tab === 'members' ? (
          <div className="grid gap-6 lg:grid-cols-12">
            {canManage && user.agencyId && (
              <div className="space-y-4 lg:col-span-4">
                <form
                  onSubmit={inviteMember}
                  className={`card space-y-3 p-5 ${
                    highlightAddUser ? 'border-2 border-[var(--ap-brand)] ring-4 ring-[var(--ap-tint)]' : ''
                  }`}
                >
                  <h2 className="font-display text-base font-bold text-ink">
                    Add Agency Counselor
                  </h2>
                  <p className="text-[11px] text-ink-mute">
                    Current tier allowance: up to {maxCounselors} branch counselors.
                  </p>
                  {error && (
                    <div className="rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700">
                      {error}
                    </div>
                  )}
                  {tempCred && (
                    <div className="rounded-lg border border-jade-600/30 bg-jade-50 p-3 text-xs text-jade-700">
                      <div className="flex items-center gap-1 font-bold">
                        <KeyRound className="h-3.5 w-3.5" /> Counselor Login Created
                      </div>
                      <div className="mt-1 font-mono text-[11px]">{tempCred.email}</div>
                      <div className="font-mono text-[11px] font-bold">{tempCred.password}</div>
                    </div>
                  )}
                  <div>
                    <label className="label-text">Full Name *</label>
                    <input
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      className="input-field"
                    />
                  </div>
                  <div>
                    <label className="label-text">Email *</label>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="input-field"
                    />
                  </div>
                  <div>
                    <label className="label-text">Phone / WhatsApp</label>
                    <input
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      className="input-field"
                    />
                  </div>
                  <div>
                    <label className="label-text">Role</label>
                    <select
                      value={role}
                      onChange={(e) =>
                        setRole(e.target.value as 'AGENCY_COUNSELOR' | 'AGENCY_ADMIN')
                      }
                      className="input-field"
                    >
                      <option value="AGENCY_COUNSELOR">Branch Counselor</option>
                      <option value="AGENCY_ADMIN">Agency Admin</option>
                    </select>
                  </div>
                  <button type="submit" className="btn-primary w-full py-2 text-xs">
                    <Plus className="h-3.5 w-3.5" /> Create Counselor Account
                  </button>
                </form>

                <div className="card p-4 text-xs">
                  <label className="flex cursor-pointer items-start gap-2.5">
                    <input
                      type="checkbox"
                      checked={hideCommissions}
                      onChange={(e) => void toggleHideCommissions(e.target.checked)}
                      className="mt-0.5 h-4 w-4 rounded border-rule text-brand-700"
                    />
                    <span>
                      <strong className="flex items-center gap-1 text-ink">
                        <ShieldCheck className="h-3.5 w-3.5 text-brand-700" /> Hide Commission Rates
                        from Counselors
                      </strong>
                      <span className="mt-0.5 block text-[11px] text-ink-soft">
                        When enabled, Branch Counselors can match &amp; submit students while only
                        Agency Admins see USD commission rates.
                      </span>
                    </span>
                  </label>
                </div>
              </div>
            )}

            <div className={`card overflow-hidden ${canManage && user.agencyId ? 'lg:col-span-8' : 'lg:col-span-12'}`}>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-surface-subtle text-[10px] uppercase text-ink-mute">
                    <tr>
                      <th className="px-4 py-3 font-semibold">Member</th>
                      <th className="px-4 py-3 font-semibold">Role</th>
                      <th className="px-4 py-3 font-semibold">Workload</th>
                      <th className="px-4 py-3 font-semibold">Status</th>
                      {canManage && <th className="px-4 py-3 text-right font-semibold">Access</th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-rule">
                    {members.map((m) => (
                      <tr key={m.id}>
                        <td className="px-4 py-3">
                          <div className="font-bold text-ink">{m.fullName}</div>
                          <div className="text-[11px] text-ink-mute">{m.email}</div>
                        </td>
                        <td className="px-4 py-3 font-semibold text-brand-800">
                          {m.role.replace(/_/g, ' ')}
                        </td>
                        <td className="px-4 py-3 text-ink-soft">
                          {m._count.assignedStudents} students · {m._count.submittedApplications} apps
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                              m.isActive ? 'bg-jade-50 text-jade-700' : 'bg-red-50 text-red-700'
                            }`}
                          >
                            {m.isActive ? 'Active' : 'Disabled'}
                          </span>
                        </td>
                        {canManage && (
                          <td className="px-4 py-3 text-right">
                            {m.id !== user.id && (
                              <button
                                type="button"
                                onClick={() => void toggleUserActive(m.id, !m.isActive)}
                                className="btn-outline py-1 text-[11px]"
                              >
                                {m.isActive ? 'Disable' : 'Re-enable'}
                              </button>
                            )}
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        ) : tab === 'roles' ? (
          <div className="space-y-4">
            <div className="grid gap-4 md:grid-cols-2">
              <div className="card space-y-3 p-5">
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-base font-bold text-ink">Agency Admin</h2>
                  <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10.5px] font-bold text-emerald-700">
                    Full Agency Control
                  </span>
                </div>
                <ul className="space-y-1.5 text-xs text-ink-soft">
                  <li>• Submit &amp; manage all student profiles, applications, and appointments</li>
                  <li>• View live Schedule A rate cards, partner wallet, and commission claims</li>
                  <li>• Configure White-Label Portal Branding &amp; upload agency logo</li>
                  <li>• Sign Master MOU agreements &amp; download Partner Certificate</li>
                  <li>• Add/disable counselors, edit payout bank details, and inspect staff logs</li>
                </ul>
              </div>
              <div className="card space-y-3 p-5">
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-base font-bold text-ink">Branch Counselor</h2>
                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[10.5px] font-bold text-slate-700">
                    Student &amp; Admissions Desk
                  </span>
                </div>
                <ul className="space-y-1.5 text-xs text-ink-soft">
                  <li>• Add students, run Program Matcher eligibility checks, and file applications</li>
                  <li>• Upload student documents, use Chat System, and check Mailbox bulletins</li>
                  <li>• Request university/embassy appointments and track visa success</li>
                  <li>• Cannot modify white-label branding, bank payout details, or disable users</li>
                  <li>
                    • Commission rate visibility:{' '}
                    <strong className="text-ink">
                      {hideCommissions ? 'Hidden from counselors' : 'Visible to counselors'}
                    </strong>
                  </li>
                </ul>
              </div>
            </div>

            {canManage && user.agencyId && (
              <div className="card p-5 text-xs">
                <label className="flex cursor-pointer items-start gap-2.5">
                  <input
                    type="checkbox"
                    checked={hideCommissions}
                    onChange={(e) => void toggleHideCommissions(e.target.checked)}
                    className="mt-0.5 h-4 w-4 rounded border-rule text-brand-700"
                  />
                  <span>
                    <strong className="flex items-center gap-1 text-ink">
                      <ShieldCheck className="h-3.5 w-3.5 text-brand-700" /> Hide Commission Rates
                      from Branch Counselors
                    </strong>
                    <span className="mt-0.5 block text-[11px] text-ink-soft">
                      When enabled, Branch Counselors can match &amp; submit students while only
                      Agency Admins view commission amounts and payout splits.
                    </span>
                  </span>
                </label>
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              {(
                [
                  { key: 'all', label: 'All Logs' },
                  { key: 'mine', label: 'My Log' },
                  { key: 'staff', label: 'Staff Logs' },
                ] as const
              ).map((s) => (
                <button
                  key={s.key}
                  type="button"
                  onClick={() => setLogScope(s.key)}
                  className={`rounded-full px-3.5 py-1 text-xs font-bold transition ${
                    logScope === s.key
                      ? 'bg-[var(--ap-brand)] text-white'
                      : 'border border-rule bg-white text-ink-soft hover:bg-surface-subtle'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>
            <div className="card overflow-hidden">
              {(() => {
                const scopedLogs =
                  logScope === 'mine'
                    ? logs.filter((l) => l.actorName === user.fullName)
                    : logScope === 'staff'
                      ? logs.filter((l) => l.actorName !== user.fullName)
                      : logs;
                return scopedLogs.length === 0 ? (
                  <div className="p-10 text-center text-sm text-ink-soft">
                    No audit events logged in this view yet.
                  </div>
                ) : (
                  <div className="divide-y divide-rule">
                    {scopedLogs.map((l) => (
                      <div key={l.id} className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 text-xs">
                        <div>
                          <span className="rounded bg-brand-50 px-2 py-0.5 font-mono text-[10px] font-bold text-brand-800">
                            {l.action}
                          </span>{' '}
                          <strong className="text-ink">{l.actorName}</strong> —{' '}
                          <span className="text-ink-soft">{l.summary}</span>
                        </div>
                        <span className="text-[11px] text-ink-mute">
                          {new Date(l.createdAt).toLocaleString()}
                        </span>
                      </div>
                    ))}
                  </div>
                );
              })()}
            </div>
          </div>
        )}
      </div>
    </PortalShell>
  );
}
