import { Suspense } from "react";
import { AuthReturn } from "@/components/auth-modal";
import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Picshow — find your good angle",
  description:
    "Find a pose for the moment, line it up in your camera, and keep the photo feeling like you.",
  applicationName: "Picshow",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Picshow",
  },
  formatDetection: {
    telephone: false,
  },
};

export const viewport: Viewport = {
  themeColor: "#f8f7f2",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable}`}>
      <body>{children}<Suspense fallback={null}><AuthReturn /></Suspense></body>
    </html>
  );
}
