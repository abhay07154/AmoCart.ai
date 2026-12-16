import type { Metadata } from "next";
import { AccountWorkspace } from "@/components/account/account-workspace";

export const metadata: Metadata = {
  title: "Account",
  description: "Manage isolated local accounts, theme preferences, and active provider status.",
};

export default function AccountPage() {
  return <AccountWorkspace />;
}
