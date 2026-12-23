import PortalShell from "@/components/portal/PortalShell";
export default function EmployeeLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <PortalShell view="employee">{children}</PortalShell>;
}
