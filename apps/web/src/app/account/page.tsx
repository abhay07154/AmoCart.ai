import type { Metadata } from "next";
import { LegacyNotice } from "@/components/ui/legacy-notice";

export const metadata: Metadata = { title: "Account" };

export default function Account() {
  return <LegacyNotice title="Account" summary="Manage your sign-in and shopping preferences in the existing workspace." href="/lens?panel=account" action="Open account settings" />;
}
