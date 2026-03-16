import { HomeDashboard } from "@/components/home-dashboard";
import { getEnvChecklist } from "@/lib/env";

export default function HomePage() {
  return <HomeDashboard envChecklist={getEnvChecklist()} />;
}
