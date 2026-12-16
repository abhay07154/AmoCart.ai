import type { Metadata } from "next";
import { VaultWorkspace } from "@/components/vault/vault-workspace";

export const metadata: Metadata = {
  title: "Vault",
  description: "Saved digital asset library, shopping bag, multi-select actions, and detail previews.",
};

export default function VaultPage() {
  return <VaultWorkspace />;
}
