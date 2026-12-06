import { Suspense } from "react";
import { IdiomsPage } from "@/components/idioms";
import { LoadingBlock } from "@/components/study-parts";

export default function Page() {
  return (
    <Suspense fallback={<LoadingBlock />}>
      <IdiomsPage />
    </Suspense>
  );
}
