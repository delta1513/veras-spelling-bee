import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./globals.css";

// Self-hosted (no network at build time) so every device shows the same font.
const nunito = localFont({
  src: "./fonts/nunito-latin.woff2",
  weight: "200 1000",
  variable: "--font-nunito",
  display: "swap",
});

// The handwriting font for the About note. Self-hosted for the same reason.
const gloria = localFont({
  src: "./fonts/gloria-hallelujah.ttf",
  weight: "400",
  variable: "--font-gloria",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Vera's Spelling Bee",
  description: "A picture-led spelling game.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  themeColor: "#ffc83d",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${nunito.variable} ${gloria.variable}`}>
      <body className="min-h-dvh">{children}</body>
    </html>
  );
}
