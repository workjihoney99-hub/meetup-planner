/** 모임 페이지가 뜨기 전 보여주는 뼈대 화면 (실제 화면과 같은 배치) */
export function MeetingSkeleton() {
  return (
    <main className="flex flex-col" aria-busy="true" aria-label="불러오는 중">
      <TopProgress />
      <div className="flex h-12 items-center justify-between">
        <span className="text-[19px] font-extrabold tracking-[-0.05em]">모여라</span>
        <span className="skel h-5 w-20" />
      </div>
      <div className="pt-6">
        <span className="skel block h-4 w-32" />
        <span className="skel mt-3 block h-8 w-56" />
        <div className="mt-5 flex items-center gap-3">
          <span className="flex">
            {[0, 1, 2].map((i) => <span key={i} className="skel h-[30px] w-[30px] rounded-full ring-2 ring-paper" style={{ marginLeft: i ? -8 : 0 }} />)}
          </span>
          <span className="skel h-4 w-28" />
        </div>
      </div>
      <div className="mt-6 grid grid-cols-3 gap-6 border-b border-line px-6 py-3.5">
        {[0, 1, 2].map((i) => <span key={i} className="skel h-4" />)}
      </div>
      <div className="pt-6">
        <span className="skel block h-7 w-44" />
        <span className="skel mt-3 block h-4 w-72 max-w-full" />
        <div className="card mt-6 grid grid-cols-7 gap-1 px-3">
          {Array.from({ length: 35 }, (_, i) => <span key={i} className="skel aspect-square rounded-xl" style={{ animationDelay: `${(i % 7) * 40}ms` }} />)}
        </div>
      </div>
    </main>
  );
}

/** 화면 맨 위에 흐르는 얇은 진행 막대 */
export function TopProgress() {
  return (
    <div className="pointer-events-none fixed inset-x-0 top-0 z-50 h-[3px] overflow-hidden" role="progressbar" aria-label="진행 중">
      <div className="progress-bar h-full w-full bg-indigo-600" />
    </div>
  );
}
