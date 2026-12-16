import type { Metadata } from "next";
import { Suspense } from "react";
import { LegacyWorkspace } from "@/components/shell/legacy-workspace";

export const metadata: Metadata = { title: "Scene Studio" };

export default function WorkspacePage() {
  return (
    <Suspense fallback={<div className="app-workspace-frame" role="status">Loading Scene Studio…</div>}>
      <LegacyWorkspace route="studio" title="Scene Studio" />
    </Suspense>
  );
}
