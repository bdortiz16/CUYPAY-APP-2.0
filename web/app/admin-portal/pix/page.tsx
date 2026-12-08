import type { Metadata } from "next";
import { PixAdminView } from "@/components/admin/views/PixAdminView";

export const metadata: Metadata = {
  title: "Pix (BRL)",
};

export default function PixPage() {
  return <PixAdminView />;
}
