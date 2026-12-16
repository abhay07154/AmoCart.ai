import { Suspense } from "react";
import { DiscoverPage } from "@/components/optics/discover-page";

export default function Discover() {
  return (
    <Suspense fallback={<div className="h-svh" />}>
      <DiscoverPage />
    </Suspense>
  );
}
