"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { clearAdminToken, getAdmin, getAdminToken } from "@/lib/admin-auth";
import { useMounted } from "@/hooks/use-mounted";
import {
  fetchAdminAuditLogs,
  type AdminAuditLog,
} from "@/lib/admin-users-api";

const PAGE_SIZE = 50;

type PageItem = number | "…";

type PaginationState = {
  page: number;
  totalPages: number;
  prevPage: number | null;
  nextPage: number | null;
  pages: PageItem[];
};

const INITIAL_PAGINATION: PaginationState = {
  page: 1,
  totalPages: 1,
  prevPage: null,
  nextPage: null,
  pages: [1],
};

const ACTION_LABELS: Record<string, string> = {
  ADMIN_CREATED: "Admin created",
  USER_IMPERSONATED: "Logged in as user",
  ROLE_CHANGED: "Role changed",
  USER_DELETED: "User deleted",
  APPLICATION_DELETED: "Application deleted",
  PAYMENT_REFUND: "Payment refunded",
};

function actionLabel(action: string) {
  if (ACTION_LABELS[action]) return ACTION_LABELS[action];
  if (action.startsWith("PAYMENT_OVERRIDE_")) {
    return `Payment set to ${action.slice("PAYMENT_OVERRIDE_".length)}`;
  }
  if (action.startsWith("STATUS_CHANGE_")) {
    return `Status set to ${action.slice("STATUS_CHANGE_".length)}`;
  }
  return action.replaceAll("_", " ").toLowerCase();
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function metadataSummary(metadata: AdminAuditLog["metadata"]) {
  if (!metadata) return "—";
  const parts: string[] = [];
  if (typeof metadata.email === "string") parts.push(metadata.email);
  if (typeof metadata.previousRole === "string" && typeof metadata.newRole === "string") {
    parts.push(
      `${metadata.previousRole.replaceAll("_", " ")} → ${metadata.newRole.replaceAll("_", " ")}`
    );
  } else if (typeof metadata.role === "string") {
    parts.push(metadata.role.replaceAll("_", " "));
  }
  if (metadata.changes && typeof metadata.changes === "object") {
    const changes = Object.entries(metadata.changes as Record<string, unknown>)
      .map(([key, value]) => `${key}: ${String(value)}`)
      .join(", ");
    if (changes) parts.push(changes);
  }
  return parts.join(" · ") || "—";
}

function TableSkeleton() {
  return (
    <div className="animate-pulse divide-y divide-slate-100">
      {Array.from({ length: 5 }).map((_, i) => (
        <div key={i} className="flex items-center gap-4 px-5 py-4">
          <div className="flex-1 space-y-2">
            <div className="h-4 w-48 rounded bg-slate-200" />
            <div className="h-3 w-64 rounded bg-slate-100" />
          </div>
        </div>
      ))}
    </div>
  );
}

export default function AdminAuditLogPage() {
  const router = useRouter();
  const mounted = useMounted();
  const [logs, setLogs] = useState<AdminAuditLog[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState<PaginationState>(INITIAL_PAGINATION);
  const [action, setAction] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadLogs = useCallback(async () => {
    const token = getAdminToken();
    const admin = getAdmin();
    if (!token) {
      router.replace("/admin/login");
      return;
    }
    if (admin?.role !== "SUPER_ADMIN") {
      setError("The audit log is available to Super Admin only.");
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const data = await fetchAdminAuditLogs({
        action: action.trim() || undefined,
        page,
        limit: PAGE_SIZE,
      });
      setLogs(data.logs);
      setTotal(data.total);
      setPagination({
        page: data.page,
        totalPages: data.totalPages,
        prevPage: data.prevPage,
        nextPage: data.nextPage,
        pages: data.pages,
      });
    } catch (e) {
      const status = (e as { status?: number }).status;
      if (status === 401) {
        clearAdminToken();
        router.replace("/admin/login");
        return;
      }
      setError(e instanceof Error ? e.message : "Failed to load audit log");
    } finally {
      setLoading(false);
    }
  }, [router, action, page]);

  useEffect(() => {
    if (!mounted) return;
    void loadLogs();
  }, [mounted, loadLogs]);

  function goToPage(next: number) {
    setPage(next);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  const rangeStart = logs.length === 0 ? 0 : (pagination.page - 1) * PAGE_SIZE + 1;
  const rangeEnd = rangeStart + logs.length - 1;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Audit log</h1>
        <p className="mt-1 text-sm text-slate-500">
          Admin history for account changes, impersonation, refunds, and application updates.
        </p>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200/80 bg-white shadow-sm">
        <div className="border-b border-slate-100 px-5 py-4">
          <input
            type="search"
            placeholder="Filter by action…"
            value={action}
            onChange={(e) => {
              setAction(e.target.value);
              setPage(1);
            }}
            className="w-full rounded-lg border border-slate-200 bg-slate-50/50 px-3 py-2.5 text-sm text-slate-900 outline-none transition focus:border-[#660066]/40 focus:bg-white focus:ring-2 focus:ring-[#660066]/10 sm:max-w-sm"
          />
        </div>

        {error && (
          <div className="border-b border-red-100 bg-red-50 px-5 py-3 text-sm text-red-800">
            {error}
          </div>
        )}

        {loading ? (
          <TableSkeleton />
        ) : logs.length === 0 ? (
          <div className="px-5 py-16 text-center">
            <p className="font-medium text-slate-900">No audit entries</p>
            <p className="mt-1 text-sm text-slate-500">
              {action
                ? "Try a different action filter."
                : "Admin actions will appear here."}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/80 text-xs font-semibold uppercase tracking-wide text-slate-500">
                  <th className="px-5 py-3.5">When</th>
                  <th className="px-5 py-3.5">Action</th>
                  <th className="px-5 py-3.5">Actor</th>
                  <th className="px-5 py-3.5">Target</th>
                  <th className="px-5 py-3.5">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {logs.map((log) => {
                  const actorName = `${log.actor.firstName} ${log.actor.lastName}`.trim();
                  const canOpenTarget =
                    log.targetType === "User" &&
                    log.action !== "USER_DELETED" &&
                    !!log.targetId;
                  return (
                    <tr key={log.id} className="align-top transition hover:bg-slate-50/60">
                      <td className="whitespace-nowrap px-5 py-4 text-slate-600">
                        {formatDate(log.createdAt)}
                      </td>
                      <td className="px-5 py-4 font-medium text-slate-900">
                        {actionLabel(log.action)}
                      </td>
                      <td className="px-5 py-4">
                        <p className="font-medium text-slate-900">{actorName || "—"}</p>
                        <p className="text-slate-500">{log.actor.email}</p>
                      </td>
                      <td className="px-5 py-4 text-slate-600">
                        {canOpenTarget ? (
                          <Link
                            href={`/admin/users/${log.targetId}`}
                            className="font-medium text-[#660066] hover:underline"
                          >
                            User
                          </Link>
                        ) : (
                          <span>{log.targetType || "—"}</span>
                        )}
                      </td>
                      <td className="max-w-xs px-5 py-4 text-slate-600">
                        {metadataSummary(log.metadata)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {!loading && logs.length > 0 && (
          <div className="flex flex-col gap-3 border-t border-slate-100 bg-slate-50/50 px-5 py-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs text-slate-500">
              Showing {rangeStart}–{rangeEnd} of {total} entr{total === 1 ? "y" : "ies"}
            </p>
            {pagination.totalPages > 1 && (
              <PaginationBar pagination={pagination} onPageChange={goToPage} />
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function PaginationBar({
  pagination,
  onPageChange,
}: {
  pagination: PaginationState;
  onPageChange: (page: number) => void;
}) {
  const { page, prevPage, nextPage, pages } = pagination;
  const base =
    "inline-flex h-8 min-w-[2rem] items-center justify-center rounded-lg border px-2.5 text-xs font-medium transition";

  return (
    <nav className="flex flex-wrap items-center gap-1.5" aria-label="Pagination">
      <button
        type="button"
        onClick={() => prevPage && onPageChange(prevPage)}
        disabled={!prevPage}
        className={`${base} border-slate-200 bg-white text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40`}
      >
        Previous
      </button>
      {pages.map((item, i) =>
        item === "…" ? (
          <span key={`gap-${i}`} className="px-1 text-xs text-slate-400">
            …
          </span>
        ) : (
          <button
            key={item}
            type="button"
            onClick={() => onPageChange(item)}
            className={`${base} ${
              item === page
                ? "border-[#660066] bg-[#660066] text-white"
                : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
            }`}
          >
            {item}
          </button>
        )
      )}
      <button
        type="button"
        onClick={() => nextPage && onPageChange(nextPage)}
        disabled={!nextPage}
        className={`${base} border-slate-200 bg-white text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40`}
      >
        Next
      </button>
    </nav>
  );
}
