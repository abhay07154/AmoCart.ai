import type { Metadata } from "next";
import { LegacyNotice } from "@/components/ui/legacy-notice";

export const metadata: Metadata = { title: "Account" };

export default function Account() {
  return <LegacyNotice title="Account" summary="Sign-in and preferences are handled by the current app until Supabase Auth replaces it. Use Sign in at the top right of any Lens or Studio page." href="/lens" action="Open Lens" />;
}
