import { createClient } from "@/lib/supabase/server";
import LoginForm from "./LoginForm";

export default async function LoginPage() {
  let fiscalYearLabel = "2026/2027";
  try {
    const supabase = await createClient();
    const { data } = await supabase
      .from("fiscal_years")
      .select("label")
      .order("start_date", { ascending: false })
      .limit(1)
      .single();
    if (data?.label) fiscalYearLabel = data.label;
  } catch {
    // fallback to default label
  }

  return <LoginForm fiscalYearLabel={fiscalYearLabel} />;
}
