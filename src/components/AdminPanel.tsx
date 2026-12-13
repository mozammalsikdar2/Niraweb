import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AppWindow,
  CheckCircle2,
  CircleAlert,
  LoaderCircle,
  RefreshCw,
  Search,
  Shield,
  Users,
  XCircle,
} from 'lucide-react';
import { auth } from '../firebase';
import {
  AdminApp,
  AdminPublishedApp,
  AdminSummary,
  AdminUser,
  getAdminApps,
  getAdminSummary,
  getAdminUsers,
  setAdminUserDisabled,
  unpublishAdminApp,
} from '../services/adminApi';

type AdminTab = 'overview' | 'users' | 'apps' | 'settings';

const cardClass =
  'rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm dark:border-white/[0.08] dark:bg-[#0D1422]';
const buttonClass =
  'inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-white/10 dark:text-slate-200 dark:hover:bg-white/[0.06]';

function formatDate(value: string | number | null | undefined): string {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? '—'
    : new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(date);
}

function MetricCard({
  label,
  value,
  icon: Icon,
  detail,
}: {
  label: string;
  value: number | string;
  icon: typeof Users;
  detail: string;
}) {
  return (
    <article className={cardClass}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm text-slate-500 dark:text-slate-400">{label}</p>
          <p className="mt-2 text-3xl font-semibold tracking-tight text-slate-900 dark:text-white">
            {value}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{detail}</p>
        </div>
        <span className="rounded-xl bg-blue-50 p-2.5 text-blue-600 dark:bg-blue-400/10 dark:text-blue-300">
          <Icon className="h-5 w-5" />
        </span>
      </div>
    </article>
  );
}

function StatusBadge({ ready }: { ready: boolean }) {
  return ready ? (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700 dark:bg-emerald-400/10 dark:text-emerald-300">
      <CheckCircle2 className="h-3.5 w-3.5" /> Ready
    </span>
  ) : (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600 dark:bg-white/[0.07] dark:text-slate-400">
      <XCircle className="h-3.5 w-3.5" /> Not configured
    </span>
  );
}

export function AdminPanel() {
  const [tab, setTab] = useState<AdminTab>('overview');
  const [summary, setSummary] = useState<AdminSummary | null>(null);
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [apps, setApps] = useState<AdminApp[]>([]);
  const [publishedApps, setPublishedApps] = useState<AdminPublishedApp[]>([]);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [nextSummary, nextUsers, nextApps] = await Promise.all([
        getAdminSummary(),
        getAdminUsers(),
        getAdminApps(),
      ]);
      setSummary(nextSummary);
      setUsers(nextUsers.users);
      setApps(nextApps.apps);
      setPublishedApps(nextApps.publishedApps);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load admin data.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const filteredUsers = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return users;
    return users.filter((user) =>
      `${user.displayName} ${user.email} ${user.uid}`.toLowerCase().includes(needle)
    );
  }, [query, users]);

  const filteredApps = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return apps;
    return apps.filter((app) =>
      `${app.title} ${app.ownerId} ${app.id}`.toLowerCase().includes(needle)
    );
  }, [apps, query]);

  const filteredPublishedApps = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return publishedApps;
    return publishedApps.filter((app) =>
      `${app.title} ${app.authorName} ${app.ownerId}`.toLowerCase().includes(needle)
    );
  }, [publishedApps, query]);

  const handleUserStatus = async (user: AdminUser) => {
    setBusyId(user.uid);
    setError(null);
    setNotice(null);
    try {
      await setAdminUserDisabled(user.uid, !user.disabled);
      setUsers((current) =>
        current.map((item) =>
          item.uid === user.uid ? { ...item, disabled: !user.disabled } : item
        )
      );
      setNotice(`${user.email || user.uid} ${user.disabled ? 'enabled' : 'disabled'}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update this account.');
    } finally {
      setBusyId(null);
    }
  };

  const handleUnpublish = async (app: AdminPublishedApp) => {
    if (!window.confirm(`Unpublish “${app.title}”? This removes its public link.`)) return;
    setBusyId(app.id);
    setError(null);
    setNotice(null);
    try {
      await unpublishAdminApp(app.id);
      setPublishedApps((current) => current.filter((item) => item.id !== app.id));
      setSummary((current) =>
        current ? { ...current, publishedApps: Math.max(0, current.publishedApps - 1) } : current
      );
      setNotice(`“${app.title}” is no longer published.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not unpublish this app.');
    } finally {
      setBusyId(null);
    }
  };

  const tabs: { id: AdminTab; label: string; icon: typeof Activity }[] = [
    { id: 'overview', label: 'Overview', icon: Activity },
    { id: 'users', label: 'Users', icon: Users },
    { id: 'apps', label: 'Apps', icon: AppWindow },
    { id: 'settings', label: 'Settings', icon: Shield },
  ];

  return (
    <main className="min-h-full flex-1 overflow-y-auto bg-slate-50/70 px-4 py-6 dark:bg-[#080D17] sm:px-7 sm:py-8">
      <div className="mx-auto max-w-6xl">
        <header className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="mb-2 inline-flex items-center gap-2 rounded-full border border-blue-200/70 bg-blue-50 px-2.5 py-1 text-xs font-medium text-blue-700 dark:border-blue-300/15 dark:bg-blue-400/10 dark:text-blue-200">
              <Shield className="h-3.5 w-3.5" /> Restricted administrator access
            </div>
            <h1 className="text-2xl font-semibold tracking-tight text-slate-950 dark:text-white sm:text-3xl">
              Admin console
            </h1>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              Manage accounts, app publishing, platform usage and provider readiness.
            </p>
          </div>
          <button type="button" className={buttonClass} onClick={() => void refresh()} disabled={loading}>
            {loading ? (
              <LoaderCircle className="h-4 w-4 animate-spin" />
            ) : (
              <RefreshCw className="h-4 w-4" />
            )}
            Refresh
          </button>
        </header>

        <nav className="mt-7 flex gap-1 overflow-x-auto border-b border-slate-200 dark:border-white/[0.08]" aria-label="Admin sections">
          {tabs.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                setTab(id);
                setQuery('');
                setError(null);
                setNotice(null);
              }}
              className={`inline-flex shrink-0 items-center gap-2 border-b-2 px-3 py-3 text-sm font-medium transition ${
                tab === id
                  ? 'border-blue-500 text-blue-700 dark:text-blue-300'
                  : 'border-transparent text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
              }`}
              aria-current={tab === id ? 'page' : undefined}
            >
              <Icon className="h-4 w-4" /> {label}
            </button>
          ))}
        </nav>

        {error && (
          <div role="alert" className="mt-5 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-200">
            <CircleAlert className="mt-0.5 h-4 w-4 shrink-0" /> {error}
          </div>
        )}
        {notice && (
          <div role="status" className="mt-5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-200">
            {notice}
          </div>
        )}

        {loading && !summary ? (
          <div className="flex min-h-64 items-center justify-center text-sm text-slate-500">
            <LoaderCircle className="mr-2 h-4 w-4 animate-spin" /> Loading secure admin data…
          </div>
        ) : tab === 'overview' ? (
          <section className="mt-6 space-y-5">
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              <MetricCard label="Registered users" value={summary?.users ?? '—'} icon={Users} detail="Firebase Authentication accounts" />
              <MetricCard label="Conversations" value={summary?.conversations ?? '—'} icon={Activity} detail="Cloud-synced chat records" />
              <MetricCard label="Saved apps" value={summary?.savedApps ?? '—'} icon={AppWindow} detail="User-owned app records" />
              <MetricCard label="Published apps" value={summary?.publishedApps ?? '—'} icon={Shield} detail="Public app links" />
            </div>
            <div className={cardClass}>
              <h2 className="font-semibold text-slate-900 dark:text-white">Platform health</h2>
              <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                {Object.entries(summary?.providers ?? {}).map(([provider, ready]) => (
                  <div key={provider} className="flex items-center justify-between rounded-xl border border-slate-200/80 px-3 py-3 dark:border-white/[0.08]">
                    <span className="text-sm capitalize text-slate-700 dark:text-slate-200">{provider}</span>
                    <StatusBadge ready={ready} />
                  </div>
                ))}
              </div>
              <p className="mt-4 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                Usage reflects stored accounts and cloud records. Per-request token and cost tracking is not currently collected.
              </p>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className={cardClass}>
                <p className="text-sm text-slate-500 dark:text-slate-400">Firebase project</p>
                <p className="mt-2 break-all font-mono text-sm text-slate-900 dark:text-white">{summary?.projectId || 'Not available'}</p>
              </div>
              <div className={cardClass}>
                <p className="text-sm text-slate-500 dark:text-slate-400">Admin security</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  <StatusBadge ready={Boolean(summary?.adminAllowlistConfigured)} />
                  <span className="text-xs text-slate-500 dark:text-slate-400">Allowlist & server credentials</span>
                </div>
              </div>
            </div>
          </section>
        ) : tab === 'users' ? (
          <section className="mt-6">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-semibold text-slate-900 dark:text-white">User accounts</h2>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Showing up to 100 Firebase accounts.</p>
              </div>
              <label className="relative block w-full sm:w-72">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search name, email or ID" className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm outline-none focus:border-blue-400 dark:border-white/10 dark:bg-[#0D1422]" />
              </label>
            </div>
            <div className={`${cardClass} overflow-x-auto p-0`}>
              <table className="w-full min-w-[700px] text-left text-sm">
                <thead className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-500 dark:border-white/[0.08] dark:text-slate-400">
                  <tr><th className="px-4 py-3">Account</th><th className="px-4 py-3">Created</th><th className="px-4 py-3">Last sign-in</th><th className="px-4 py-3">Status</th><th className="px-4 py-3 text-right">Action</th></tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-white/[0.06]">
                  {filteredUsers.map((user) => (
                    <tr key={user.uid}>
                      <td className="px-4 py-3">
                        <div className="font-medium text-slate-900 dark:text-white">{user.displayName || 'Unnamed account'}</div>
                        <div className="text-xs text-slate-500">{user.email || user.uid}</div>
                      </td>
                      <td className="px-4 py-3 text-slate-600 dark:text-slate-300">{formatDate(user.createdAt)}</td>
                      <td className="px-4 py-3 text-slate-600 dark:text-slate-300">{formatDate(user.lastSignInAt)}</td>
                      <td className="px-4 py-3"><StatusBadge ready={!user.disabled} /></td>
                      <td className="px-4 py-3 text-right">
                        <button type="button" className={buttonClass} onClick={() => void handleUserStatus(user)} disabled={busyId === user.uid || user.uid === auth.currentUser?.uid} title={user.uid === auth.currentUser?.uid ? 'You cannot disable your own administrator account.' : undefined}>
                          {busyId === user.uid && <LoaderCircle className="h-3.5 w-3.5 animate-spin" />}
                          {user.disabled ? 'Enable' : 'Disable'}
                        </button>
                      </td>
                    </tr>
                  ))}
                  {filteredUsers.length === 0 && <tr><td colSpan={5} className="px-4 py-10 text-center text-slate-500">No matching users.</td></tr>}
                </tbody>
              </table>
            </div>
          </section>
        ) : tab === 'apps' ? (
          <section className="mt-6 space-y-7">
            <label className="relative block w-full sm:ml-auto sm:w-72">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search app or owner" className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm outline-none focus:border-blue-400 dark:border-white/10 dark:bg-[#0D1422]" />
            </label>
            <div>
              <div className="mb-3"><h2 className="font-semibold text-slate-900 dark:text-white">Saved apps</h2><p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Showing up to 100 recent app records. App source code is not exposed here.</p></div>
              <div className={`${cardClass} overflow-x-auto p-0`}>
                <table className="w-full min-w-[600px] text-left text-sm">
                  <thead className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-500 dark:border-white/[0.08] dark:text-slate-400"><tr><th className="px-4 py-3">App</th><th className="px-4 py-3">Owner UID</th><th className="px-4 py-3">Updated</th><th className="px-4 py-3">Publication</th></tr></thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-white/[0.06]">
                    {filteredApps.map((app) => <tr key={`${app.ownerId}/${app.id}`}><td className="px-4 py-3 font-medium text-slate-900 dark:text-white">{app.title}</td><td className="px-4 py-3 font-mono text-xs text-slate-500">{app.ownerId}</td><td className="px-4 py-3 text-slate-600 dark:text-slate-300">{formatDate(app.updatedAt)}</td><td className="px-4 py-3 text-slate-600 dark:text-slate-300">{app.publishedSlug || 'Private'}</td></tr>)}
                    {filteredApps.length === 0 && <tr><td colSpan={4} className="px-4 py-10 text-center text-slate-500">No matching apps.</td></tr>}
                  </tbody>
                </table>
              </div>
            </div>
            <div>
              <div className="mb-3"><h2 className="font-semibold text-slate-900 dark:text-white">Published apps</h2><p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Unpublishing removes the public document but keeps the owner's private saved app.</p></div>
              <div className={`${cardClass} overflow-x-auto p-0`}>
                <table className="w-full min-w-[650px] text-left text-sm">
                  <thead className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-500 dark:border-white/[0.08] dark:text-slate-400"><tr><th className="px-4 py-3">App</th><th className="px-4 py-3">Author</th><th className="px-4 py-3">Updated</th><th className="px-4 py-3 text-right">Action</th></tr></thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-white/[0.06]">
                    {filteredPublishedApps.map((app) => <tr key={app.id}><td className="px-4 py-3"><div className="font-medium text-slate-900 dark:text-white">{app.title}</div><div className="text-xs text-slate-500">/?app={app.id}</div></td><td className="px-4 py-3 text-slate-600 dark:text-slate-300">{app.authorName}</td><td className="px-4 py-3 text-slate-600 dark:text-slate-300">{formatDate(app.updatedAt)}</td><td className="px-4 py-3 text-right"><button type="button" className={buttonClass} onClick={() => void handleUnpublish(app)} disabled={busyId === app.id}>{busyId === app.id && <LoaderCircle className="h-3.5 w-3.5 animate-spin" />}Unpublish</button></td></tr>)}
                    {filteredPublishedApps.length === 0 && <tr><td colSpan={4} className="px-4 py-10 text-center text-slate-500">No matching published apps.</td></tr>}
                  </tbody>
                </table>
              </div>
            </div>
          </section>
        ) : (
          <section className="mt-6 grid gap-4 lg:grid-cols-2">
            <div className={cardClass}>
              <h2 className="font-semibold text-slate-900 dark:text-white">AI providers</h2>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Readiness only. Keys are never returned to the browser.</p>
              <div className="mt-4 space-y-3">
                {Object.entries(summary?.providers ?? {}).map(([provider, ready]) => (
                  <div key={provider} className="flex items-center justify-between border-b border-slate-100 pb-3 last:border-0 dark:border-white/[0.06]">
                    <span className="text-sm capitalize text-slate-700 dark:text-slate-200">{provider}</span><StatusBadge ready={ready} />
                  </div>
                ))}
              </div>
            </div>
            <div className={cardClass}>
              <h2 className="font-semibold text-slate-900 dark:text-white">Security configuration</h2>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Sensitive credentials are managed in the deployment environment, not this browser.</p>
              <div className="mt-4 space-y-3">
                <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-3 dark:border-white/[0.06]"><span className="text-sm text-slate-700 dark:text-slate-200">Admin email allowlist</span><StatusBadge ready={Boolean(summary?.adminAllowlistConfigured)} /></div>
                <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-3 dark:border-white/[0.06]"><span className="text-sm text-slate-700 dark:text-slate-200">Firebase Admin credentials</span><StatusBadge ready={Boolean(summary?.firebaseAdminConfigured)} /></div>
                <div className="flex items-center justify-between gap-3"><span className="text-sm text-slate-700 dark:text-slate-200">Firebase project ID</span><span className="break-all text-right font-mono text-xs text-slate-500">{summary?.projectId || 'Not configured'}</span></div>
              </div>
            </div>
            <div className={`${cardClass} lg:col-span-2`}>
              <h2 className="font-semibold text-slate-900 dark:text-white">Configure secrets</h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">Set <code className="rounded bg-slate-100 px-1 dark:bg-white/10">ADMIN_EMAILS</code> to the comma-separated, verified Google account emails allowed into this console. Add <code className="rounded bg-slate-100 px-1 dark:bg-white/10">FIREBASE_SERVICE_ACCOUNT</code> as the service-account JSON in your hosting provider's encrypted environment variables, then redeploy. Never put these credentials in frontend code or commit them.</p>
            </div>
          </section>
        )}
      </div>
    </main>
  );
}
