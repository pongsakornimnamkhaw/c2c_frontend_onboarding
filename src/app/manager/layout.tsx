import PortalShell from "@/components/portal/PortalShell";
export default function ManagerLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <PortalShell view="manager">{children}</PortalShell>;
}
