import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "WA Budget Explorer | Golden Analytics POC",
  description: "Plain-English exploration of Washington State vendor payments",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="antialiased">{children}</body>
    </html>
  );
}
