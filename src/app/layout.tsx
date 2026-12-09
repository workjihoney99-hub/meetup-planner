import type { Metadata, Viewport } from "next";
import "pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css";
import "./globals.css";

export const metadata: Metadata = {
  title: "모여라 - 친구 약속 잡기",
  description: "링크 하나로 친구들과 되는 날짜와 만날 동네를 정해요.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#f5f3ef",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ko" className="h-full antialiased">
      <body className="min-h-full bg-paper text-slate-900">
        <div className="mx-auto flex min-h-full max-w-xl flex-col px-4 pb-16 pt-4">{children}</div>
      </body>
    </html>
  );
}
