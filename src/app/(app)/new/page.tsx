import type { Metadata } from "next";
import { Suspense } from "react";
import { NewProjectScreen } from "@/components/new-project-screen";
import { Skeleton } from "@/components/ui";

export const metadata: Metadata = { title: "New project" };

export default function NewProjectPage() {
  // The screen reads ?mode= with useSearchParams.
  return (
    <Suspense fallback={<Skeleton rows={3} />}>
      <NewProjectScreen />
    </Suspense>
  );
}
