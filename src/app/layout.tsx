import "./globals.css";
import type { Metadata, Viewport } from "next";

export const metadata: Metadata = {
  title: "Rhema",
  description: "Plataforma Rhema",
  manifest: "/manifest.webmanifest",
};
export const viewport: Viewport = { themeColor: "#4a1a7a", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      <body>{children}</body>
    </html>
  );
}
