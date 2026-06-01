import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "引註秘書 | Taiwan Legal Citation Secretary",
  description:
    "Self-hostable legal citation generator for Taiwan law thesis writing.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-Hant">
      <body>{children}</body>
    </html>
  );
}
