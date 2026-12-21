import type { ReactNode } from "react";

import { ProtectedWorkspace } from "@/components/protected-workspace";

export default function DashboardLayout({
  children,
}: {
  children: ReactNode;
}) {
  return <ProtectedWorkspace>{children}</ProtectedWorkspace>;
}
