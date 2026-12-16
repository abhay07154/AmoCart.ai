import type { Metadata } from "next";
import { CompareWorkspace } from "@/components/compare/compare-workspace";

export const metadata: Metadata = {
  title: "Compare",
  description: "Side-by-side retailer price comparison synchronized with Video Lens and Vault.",
};

export default function ComparePage() {
  return <CompareWorkspace />;
}
