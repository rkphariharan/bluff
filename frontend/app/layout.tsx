import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Bluff Demo",
  description: "AI-powered comparison and one-click redirect platform demo"
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
