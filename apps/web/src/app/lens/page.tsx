import type { Metadata } from "next";
import { Suspense } from "react";
import { LegacyWorkspace } from "@/components/shell/legacy-workspace";

export const metadata: Metadata = { title: "Video Lens" };

export default function WorkspacePage() {
  return (
    <Suspense fallback={<div className="app-workspace-frame" role="status">Loading Video Lens…</div>}>
      <LegacyWorkspace route="lens" title="Video Lens" />
    </Suspense>
  );
}
