import type { Metadata } from "next";
import { LegacyNotice } from "@/components/ui/legacy-notice";

export const metadata: Metadata = { title: "Compare" };

export default function Compare() {
  return <LegacyNotice title="Compare" summary="Side-by-side price comparison is being rebuilt. The working version opens from the Compare button in Lens and Studio." href="/lens?panel=compare" action="Compare in Lens" />;
}
