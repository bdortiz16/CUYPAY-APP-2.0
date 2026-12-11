import type { Metadata } from "next";
import { Suspense } from "react";
import { BusinessesAdminView } from "@/components/admin/views/BusinessesAdminView";

export const metadata: Metadata = { title: "Neo Empresas" };

export default function Page() {
  return (
    <Suspense fallback={null}>
      <BusinessesAdminView />
    </Suspense>
  );
}
