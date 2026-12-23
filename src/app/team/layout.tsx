import PortalShell from "@/components/portal/PortalShell";
export default function TeamLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <PortalShell view="team">{children}</PortalShell>;
}
