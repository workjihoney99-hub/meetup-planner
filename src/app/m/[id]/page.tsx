import { Suspense } from "react";
import MeetingApp from "@/components/MeetingApp";

async function Meeting({ params, searchParams }: PageProps<"/m/[id]">) {
  const { id } = await params;
  const { created } = await searchParams;
  return <MeetingApp id={id} justCreated={created === "1"} />;
}

export default function MeetingPage(props: PageProps<"/m/[id]">) {
  return (
    <Suspense fallback={<p className="mt-20 text-center text-slate-400">불러오는 중…</p>}>
      <Meeting {...props} />
    </Suspense>
  );
}
