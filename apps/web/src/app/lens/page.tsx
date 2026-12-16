import type { Metadata } from "next";
import { Suspense } from "react";
import { LensWorkspace } from "@/components/lens/lens-workspace";

export const metadata: Metadata = {
  title: "Video Lens",
  description: "Inspect any video frame or photo on-device, identify objects, and compare cross-retailer prices.",
};

export default function LensPage() {
  return (
    <Suspense
      fallback={
        <div
          className="mx-auto w-full max-w-[1600px] px-[var(--app-gutter)] py-6 lg:py-8"
          aria-busy="true"
        >
          <div className="skeleton h-6 w-48 rounded-full" />
          <div className="skeleton mt-3 h-11 w-72 rounded-xl" />
          <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="skeleton aspect-video w-full rounded-2xl lg:col-span-7" />
            <div className="skeleton h-[420px] w-full rounded-2xl lg:col-span-5" />
          </div>
        </div>
      }
    >
      <LensWorkspace />
    </Suspense>
  );
}
