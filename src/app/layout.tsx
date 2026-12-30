import type { Metadata } from "next";
import type { ReactNode } from "react";
import localFont from "next/font/local";
import { SkipLink } from "@/components/ui/skip-link";
import "./globals.css";

const jost = localFont({
  src: [
    {
      path: "../../assets/fonts/jost/Jost-400-Book.ttf",
      weight: "400",
      style: "normal",
    },
    {
      path: "../../assets/fonts/jost/Jost-500-Medium.ttf",
      weight: "500",
      style: "normal",
    },
    {
      path: "../../assets/fonts/jost/Jost-700-Bold.ttf",
      weight: "700",
      style: "normal",
    },
  ],
  variable: "--font-jost",
  display: "swap",
});

const ibmPlexSans = localFont({
  src: [
    {
      path: "../../assets/fonts/ibm-plex-sans/IBMPlexSans-Regular.ttf",
      weight: "400",
      style: "normal",
    },
    {
      path: "../../assets/fonts/ibm-plex-sans/IBMPlexSans-Bold.ttf",
      weight: "700",
      style: "normal",
    },
  ],
  variable: "--font-ibm-plex-sans",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Digital Heroes",
  description:
    "Web-to-print for labels, race numbers, MTB boards, stamps, trophies, and laser-cut work.",
};

export default function RootLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <html
      lang="en"
      className={`${jost.variable} ${ibmPlexSans.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-base text-ink">
        <SkipLink />
        {children}
      </body>
    </html>
  );
}
