import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "ToDo ガントチャート",
  description: "今日+明日のタイムラインにToDoの作業時間をクリックで割り当てるガントチャートアプリ",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ja" className="h-full">
      <body className="min-h-full bg-canvas text-ink antialiased">{children}</body>
    </html>
  );
}
