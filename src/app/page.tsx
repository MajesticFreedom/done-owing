import { Planner } from "@/components/planner";
import { communityHref } from "@/lib/community";

export default function Page() {
  const communityUrl = communityHref(process.env.NEXT_PUBLIC_COMMUNITY_URL);
  return <Planner communityUrl={communityUrl} />;
}
