import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./globals.css";
import { cookies } from "next/headers";

const geistSans = localFont({
  src: "./fonts/Geist.woff2",
  variable: "--font-geist-sans",
  weight: "100 900",
  display: "swap",
});

const kanit = localFont({
  src: [
    { path: "./fonts/Kanit-Regular.ttf", weight: "400" },
    { path: "./fonts/Kanit-Medium.ttf", weight: "500" },
    { path: "./fonts/Kanit-SemiBold.ttf", weight: "600" },
    { path: "./fonts/Kanit-Bold.ttf", weight: "700" },
  ],
  variable: "--font-kanit",
  display: "swap",
  preload: false,
});

export const metadata: Metadata = {
  title: "elsewhere — your personal trip planner",
  description: "A personal place for the routes, stops, and little details you want to remember.",
};

// The document language is set from the request, including on the 404 page.
export const instant = false;

export const viewport: Viewport = { viewportFit: "cover", themeColor: "#f5f1eb" };

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const language = (await cookies()).get("language")?.value === "th" ? "th" : "en";
  return (
      <html lang={language} className={`${geistSans.variable} ${kanit.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
