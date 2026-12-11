import type { Metadata } from "next";
import { BusinessesAdminView } from "@/components/admin/views/BusinessesAdminView";

export const metadata: Metadata = { title: "Neo Empresas" };

export default function Page() {
  return <BusinessesAdminView />;
}
