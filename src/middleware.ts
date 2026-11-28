// ===========================================================
// نظام إمداد - Middleware: Session Refresh + CSRF + Route Guard
// ===========================================================
import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import type { UserRole } from "@/lib/roles";

const PUBLIC_PATHS = ["/login"];

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // 1. حماية CSRF للطلبات المعدّلة للبيانات على /api/
  if (
    pathname.startsWith("/api/") &&
    ["POST", "PUT", "PATCH", "DELETE"].includes(request.method)
  ) {
    const origin = request.headers.get("origin");
    if (origin) {
      try {
        const originUrl = new URL(origin);
        const expectedHost =
          request.headers.get("x-forwarded-host") ||
          request.headers.get("host") ||
          request.nextUrl.host;
        if (originUrl.host !== expectedHost) {
          return NextResponse.json(
            { error: "طلب غير مسموح من مصدر خارجي" },
            { status: 403 }
          );
        }
      } catch {
        return NextResponse.json(
          { error: "مصدر الطلب غير صالح" },
          { status: 403 }
        );
      }
    }
  }

  let supabaseResponse = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value)
          );
          supabaseResponse = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          );
        },
      },
    }
  );

  // تحديث الجلسة والتحقق من الهوية على الخادم
  const {
    data: { user },
  } = await supabase.auth.getUser();

  // السماح للمسارات العامة (إعادة التوجيه لطلبات GET فقط حتى لا تتعطل Server Actions)
  if (PUBLIC_PATHS.some((p) => pathname.startsWith(p))) {
    if (user && request.method === "GET") {
      return NextResponse.redirect(new URL("/", request.url));
    }
    return supabaseResponse;
  }

  // حماية مسارات API
  if (pathname.startsWith("/api/")) {
    if (!user) {
      return NextResponse.json(
        { error: "انتهت صلاحية الجلسة، يرجى إعادة تسجيل الدخول" },
        { status: 401 }
      );
    }
    return supabaseResponse;
  }

  // إعادة توجيه المستخدم غير المسجّل لصفحة الدخول
  if (!user) {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  // التحقق من تفعيل الحساب والدور من قاعدة البيانات
  const { data: profile } = await supabase
    .from("profiles")
    .select("role, custom_permissions, is_active")
    .eq("id", user.id)
    .single();

  if (!profile || !profile.is_active) {
    await supabase.auth.signOut();
    return NextResponse.redirect(
      new URL("/login?error=account_inactive", request.url)
    );
  }

  const role = profile.role as UserRole;
  const customPerms: string[] = Array.isArray(profile.custom_permissions)
    ? profile.custom_permissions
    : [];

  // حارس المسارات حسب مصفوفة الصلاحيات
  if (pathname.startsWith("/admin")) {
    const isSupervisorOrCustomRef =
      (role === "supervisor" || customPerms.includes("MANAGE_REFERENCE")) &&
      (pathname.startsWith("/admin/technical-bodies") ||
        pathname.startsWith("/admin/categories") ||
        pathname.startsWith("/admin/companies") ||
        pathname.startsWith("/admin/storage-locations"));
    const isContractsRef =
      role === "contracts" &&
      (pathname.startsWith("/admin/companies") ||
        pathname.startsWith("/admin/storage-locations"));
    const isCustomAudit =
      customPerms.includes("VIEW_AUDIT_LOG") &&
      pathname.startsWith("/admin/audit");

    if (role !== "admin" && !isSupervisorOrCustomRef && !isContractsRef && !isCustomAudit) {
      return NextResponse.redirect(new URL("/", request.url));
    }
  }

  if (
    pathname === "/sor/new" ||
    (pathname.startsWith("/sor/") && pathname.endsWith("/edit"))
  ) {
    if (role !== "finance_entry" && !customPerms.includes("CREATE_SOR")) {
      return NextResponse.redirect(new URL("/sor", request.url));
    }
  }

  if (
    pathname === "/pdn/new" ||
    (pathname.startsWith("/pdn/") && pathname.endsWith("/edit"))
  ) {
    if (role !== "contracts" && !customPerms.includes("CREATE_PDN")) {
      return NextResponse.redirect(new URL("/pdn", request.url));
    }
  }

  if (
    pathname === "/payments/new" &&
    role !== "finance_letters" &&
    role !== "admin" &&
    !customPerms.includes("CREATE_PAYMENT")
  ) {
    return NextResponse.redirect(new URL("/payments", request.url));
  }

  if (
    pathname.startsWith("/payments/") &&
    pathname.endsWith("/letter") &&
    !["finance_letters", "contracts", "admin"].includes(role) &&
    !customPerms.includes("ISSUE_LETTER")
  ) {
    return NextResponse.redirect(new URL("/payments", request.url));
  }

  return supabaseResponse;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
