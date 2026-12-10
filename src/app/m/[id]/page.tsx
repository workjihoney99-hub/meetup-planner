import { Suspense } from "react";
import MeetingApp from "@/components/MeetingApp";
import { MeetingSkeleton } from "@/components/Skeleton";

async function Meeting({ params, searchParams }: PageProps<"/m/[id]">) {
  const { id } = await params;
  const { created, host } = await searchParams;
  return <MeetingApp id={id} justCreated={created === "1"} hostParam={typeof host === "string" ? host : undefined} />;
}

export default function MeetingPage(props: PageProps<"/m/[id]">) {
  return (
    <Suspense fallback={<MeetingSkeleton />}>
      <Meeting {...props} />
    </Suspense>
  );
}
