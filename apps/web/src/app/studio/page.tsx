import type { Metadata } from "next";
import { StudioWorkspace } from "@/components/studio/studio-workspace";

export const metadata: Metadata = {
  title: "Scene Studio",
  description: "Inspect Lens analysis sessions, search the scene catalog, and plan budget-checked mixes.",
};

export default function StudioPage() {
  return <StudioWorkspace />;
}
