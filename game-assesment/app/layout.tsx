import type { Metadata, Viewport } from "next";
import "./globals.css";
import "./racing.css";
import "./gameplay.css";
import "./presentation.css";
import "./motorfest.css";

export const metadata: Metadata = {
  title: "APEX Motorfest | Your Next Great Drive",
  description: "An original browser racing project with a cinematic garage, licensed circuit library, suspension physics, drifting and nitro.",
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: "#1b3025" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className="h-full antialiased"
    >
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
