import type { Metadata } from "next";
import { DM_Sans, Manrope } from "next/font/google";
import "./globals.css";

const dmSans = DM_Sans({
  subsets: ["latin"],
  variable: "--font-dm-sans",
  weight: ["400", "500", "600", "700"],
});

const manrope = Manrope({
  subsets: ["latin"],
  variable: "--font-manrope",
  weight: ["500", "600", "700", "800"],
});

export const metadata: Metadata = {
  title: "FlowPro — AI Business Process Automation Platform",
  description:
    "Automate. Optimize. Grow. Streamline workflows, extract invoice and document data, triage emails, and empower customer support with FlowPro.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${dmSans.variable} ${manrope.variable}`}>
      <body className="min-h-screen bg-[#f6f8fc] text-[#17243b] antialiased">
        {children}
      </body>
    </html>
  );
}
