import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { fetchAllRows } from "@/lib/supabase/fetch-all";
import { getCurrentUser } from "@/lib/auth-server";
import { ROLE_LABELS, type UserRole } from "@/lib/roles";

export interface StaffPerformanceRow {
  id: string;
  fullName: string;
  role: UserRole;
  roleLabel: string;
  department: string;
  activeToday: boolean;
  todayPdn: number;
  todaySor: number;
  todayPay: number;
  todayCount: number;
  todayAmount: number;
  todaySharePct: number;
  weekCount: number;
  weekAmount: number;
  monthCount: number;
  monthAmount: number;
  totalCount: number;
  totalAmount: number;
}

export interface StaffPerformancePayload {
  isAdmin: boolean;
  updatedAt: string;
  myStats: {
    fullName: string;
    todayPdn: number;
    todaySor: number;
    todayPay: number;
    todayPdnAmount: number;
    todaySorAmount: number;
    todayCount: number;
    todayAmount: number;
    todaySharePct: number;
    weekCount: number;
    weekAmount: number;
    monthCount: number;
    monthAmount: number;
    totalCount: number;
    totalAmount: number;
  };
  systemSummary: {
    totalTodayCount: number;
    totalTodayPdn: number;
    totalTodaySor: number;
    totalTodayPay: number;
    totalTodayPdnAmount: number;
    totalTodaySorAmount: number;
    totalTodayAmount: number;
    totalWeekCount: number;
    totalMonthCount: number;
    totalAllTimeCount: number;
    activeStaffToday: number;
    totalStaff: number;
  };
  staffRows: StaffPerformanceRow[];
}

function getCairoDateBoundaries() {
  const now = new Date();
  const todayStr = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Cairo",
  }).format(now); // YYYY-MM-DD

  const [y, m, d] = todayStr.split("-").map(Number);
  const todayStart = new Date(`${todayStr}T00:00:00+02:00`);

  // Start of week (Saturday in Egypt) or last 7 days
  const weekDate = new Date(Date.UTC(y, m - 1, d - 6));
  const weekStr = weekDate.toISOString().slice(0, 10);
  const weekStart = new Date(`${weekStr}T00:00:00+02:00`);

  // Start of current month
  const monthStr = `${y}-${String(m).padStart(2, "0")}-01`;
  const monthStart = new Date(`${monthStr}T00:00:00+02:00`);

  return {
    todayStartMs: todayStart.getTime(),
    weekStartMs: weekStart.getTime(),
    monthStartMs: monthStart.getTime(),
    todayStartIso: todayStart.toISOString(),
  };
}

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "غير مصرح" }, { status: 401 });
  }

  const isAdmin = user.role === "admin";
  const db = isAdmin ? createAdminClient() : await createClient();
  const { todayStartMs, weekStartMs, monthStartMs, todayStartIso } =
    getCairoDateBoundaries();

  const [pdns, sors, payments, profilesRes, bodiesRes, loginsRes] =
    await Promise.all([
      fetchAllRows((from, to) =>
        db
          .from("priced_delivery_notes")
          .select("created_by, amount, created_at")
          .range(from, to)
      ),
      fetchAllRows((from, to) =>
        db
          .from("supply_order_requests")
          .select("registered_by, total_amount, created_at")
          .range(from, to)
      ),
      fetchAllRows((from, to) =>
        db
          .from("payments")
          .select("created_by, selected_amount, created_at")
          .range(from, to)
      ),
      isAdmin
        ? db
            .from("profiles")
            .select("id, full_name, role, technical_body_id, is_active")
            .eq("is_active", true)
            .order("full_name")
        : Promise.resolve({ data: [] }),
      isAdmin
        ? db.from("technical_bodies").select("id, name_ar")
        : Promise.resolve({ data: [] }),
      isAdmin
        ? db
            .from("audit_log")
            .select("actor_id")
            .eq("action", "LOGIN")
            .gte("created_at", todayStartIso)
        : Promise.resolve({ data: [] }),
    ]);

  interface UserBucket {
    todayPdn: number;
    todaySor: number;
    todayPay: number;
    todayPdnAmount: number;
    todaySorAmount: number;
    todayCount: number;
    todayAmount: number;
    weekCount: number;
    weekAmount: number;
    monthCount: number;
    monthAmount: number;
    totalCount: number;
    totalAmount: number;
  }

  const emptyBucket = (): UserBucket => ({
    todayPdn: 0,
    todaySor: 0,
    todayPay: 0,
    todayPdnAmount: 0,
    todaySorAmount: 0,
    todayCount: 0,
    todayAmount: 0,
    weekCount: 0,
    weekAmount: 0,
    monthCount: 0,
    monthAmount: 0,
    totalCount: 0,
    totalAmount: 0,
  });

  const byUser = new Map<string, UserBucket>();
  const getBucket = (uid: string) => {
    let b = byUser.get(uid);
    if (!b) {
      b = emptyBucket();
      byUser.set(uid, b);
    }
    return b;
  };

  let totalTodayCount = 0;
  let totalTodayPdn = 0;
  let totalTodaySor = 0;
  let totalTodayPay = 0;
  let totalTodayPdnAmount = 0;
  let totalTodaySorAmount = 0;
  let totalTodayAmount = 0;
  let totalWeekCount = 0;
  let totalMonthCount = 0;
  let totalAllTimeCount = 0;

  const recordItem = (
    uid: string | null | undefined,
    createdAt: string | null | undefined,
    amount: number,
    kind: "pdn" | "sor" | "pay"
  ) => {
    if (!uid) return;
    const b = getBucket(uid);
    const ts = createdAt ? Date.parse(createdAt) : 0;
    const amt = Number(amount) || 0;

    b.totalCount += 1;
    b.totalAmount += amt;
    totalAllTimeCount += 1;

    if (ts >= monthStartMs) {
      b.monthCount += 1;
      b.monthAmount += amt;
      totalMonthCount += 1;
    }
    if (ts >= weekStartMs) {
      b.weekCount += 1;
      b.weekAmount += amt;
      totalWeekCount += 1;
    }
    if (ts >= todayStartMs) {
      b.todayCount += 1;
      b.todayAmount += amt;
      if (kind === "pdn") {
        b.todayPdn += 1;
        b.todayPdnAmount += amt;
        totalTodayPdn += 1;
        totalTodayPdnAmount += amt;
      } else if (kind === "sor") {
        b.todaySor += 1;
        b.todaySorAmount += amt;
        totalTodaySor += 1;
        totalTodaySorAmount += amt;
      } else {
        b.todayPay += 1;
        totalTodayPay += 1;
      }
      totalTodayCount += 1;
      totalTodayAmount += amt;
    }
  };

  for (const p of pdns || []) {
    recordItem(p.created_by, p.created_at, Number(p.amount), "pdn");
  }
  for (const s of sors || []) {
    recordItem(s.registered_by, s.created_at, Number(s.total_amount), "sor");
  }
  for (const py of payments || []) {
    recordItem(py.created_by, py.created_at, Number(py.selected_amount), "pay");
  }

  const myB = byUser.get(user.id) || emptyBucket();
  const mySharePct =
    totalTodayCount > 0
      ? Number(((myB.todayCount / totalTodayCount) * 100).toFixed(1))
      : 0;

  let staffRows: StaffPerformanceRow[] = [];
  let activeStaffToday = 0;
  let totalStaff = 0;

  if (isAdmin) {
    const bodyMap = new Map(
      ((bodiesRes.data || []) as { id: string; name_ar: string }[]).map((b) => [
        b.id,
        b.name_ar,
      ])
    );
    const loginSet = new Set(
      ((loginsRes.data || []) as { actor_id: string | null }[])
        .map((l) => l.actor_id)
        .filter(Boolean) as string[]
    );

    const profiles = (profilesRes.data || []) as {
      id: string;
      full_name: string;
      role: UserRole;
      technical_body_id: string | null;
    }[];
    totalStaff = profiles.length;

    staffRows = profiles
      .map((p) => {
        const b = byUser.get(p.id) || emptyBucket();
        const activeToday = loginSet.has(p.id) || b.todayCount > 0;
        if (activeToday) activeStaffToday += 1;
        return {
          id: p.id,
          fullName: p.full_name,
          role: p.role,
          roleLabel: ROLE_LABELS[p.role] || p.role,
          department: p.technical_body_id
            ? bodyMap.get(p.technical_body_id) || "—"
            : "عام",
          activeToday,
          todayPdn: b.todayPdn,
          todaySor: b.todaySor,
          todayPay: b.todayPay,
          todayCount: b.todayCount,
          todayAmount: b.todayAmount,
          todaySharePct:
            totalTodayCount > 0
              ? Number(((b.todayCount / totalTodayCount) * 100).toFixed(1))
              : 0,
          weekCount: b.weekCount,
          weekAmount: b.weekAmount,
          monthCount: b.monthCount,
          monthAmount: b.monthAmount,
          totalCount: b.totalCount,
          totalAmount: b.totalAmount,
        };
      })
      .sort(
        (a, b) =>
          b.todayCount - a.todayCount ||
          b.weekCount - a.weekCount ||
          b.monthCount - a.monthCount ||
          b.totalCount - a.totalCount
      );
  }

  const payload: StaffPerformancePayload = {
    isAdmin,
    updatedAt: new Date().toISOString(),
    myStats: {
      fullName: user.fullName,
      ...myB,
      todaySharePct: mySharePct,
    },
    systemSummary: {
      totalTodayCount,
      totalTodayPdn,
      totalTodaySor,
      totalTodayPay,
      totalTodayPdnAmount,
      totalTodaySorAmount,
      totalTodayAmount,
      totalWeekCount,
      totalMonthCount,
      totalAllTimeCount,
      activeStaffToday,
      totalStaff,
    },
    staffRows,
  };

  return NextResponse.json(payload);
}
