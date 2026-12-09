import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "모여라 - 친구 약속 잡기",
  description: "링크 하나로 되는 시간과 중간지점을 한 번에 정해요.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#ffffff",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ko" className="h-full antialiased">
      <body className="min-h-full bg-slate-50 text-slate-900">
        <div className="mx-auto flex min-h-full max-w-xl flex-col px-4 pb-16 pt-6">{children}</div>
      </body>
    </html>
  );
}
