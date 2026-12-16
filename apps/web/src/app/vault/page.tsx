import type { Metadata } from "next";
import { LegacyNotice } from "@/components/ui/legacy-notice";

export const metadata: Metadata = { title: "Vault" };

export default function Vault() {
  return <LegacyNotice title="Vault" summary="Your saved products and collections are kept by the current app, and anything you save here appears there too. The rebuilt Vault is next." href="/legacy?panel=saved" action="Open saved products" />;
}
