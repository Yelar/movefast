import type { Metadata } from "next";
import { Cairo, Space_Grotesk } from "next/font/google";

import "./globals.css";

const uiFont = Space_Grotesk({
  variable: "--font-ui",
  subsets: ["latin"],
});

const arabicFont = Cairo({
  variable: "--font-ar",
  subsets: ["arabic", "latin"],
});

export const metadata: Metadata = {
  title: "Field Guidance Agent MVP",
  description: "Mobile + web field guidance MVP for UAE government workflows",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className={`${uiFont.variable} ${arabicFont.variable} min-h-screen bg-app`}>{children}</body>
    </html>
  );
}
