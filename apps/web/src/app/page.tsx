import { Suspense } from "react";
import { DiscoverView } from "@/components/discover/discover-view";

export default function Discover() {
  return (
    <Suspense fallback={<div className="mx-auto h-[420px] max-w-[1360px] px-8 pt-12"><div className="skeleton h-full rounded-2xl" /></div>}>
      <DiscoverView />
    </Suspense>
  );
}
