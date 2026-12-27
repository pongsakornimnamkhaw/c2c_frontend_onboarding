import LiveTemplates from "@/components/hr/LiveTemplates";
import Templates from "@/components/hr/Templates";
import { apiMode } from "@/lib/dataSource";
export default function Page() {
  return apiMode ? <LiveTemplates /> : <Templates />;
}
