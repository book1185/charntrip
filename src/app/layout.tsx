import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./globals.css";
import { cookies } from "next/headers";
import { ToastProvider } from "@/components/ui/toast";

const geistSans = localFont({
  src: "./fonts/Geist.woff2",
  variable: "--font-geist-sans",
  weight: "100 900",
  display: "swap",
});

const kanit = localFont({
  src: [
    // Map Thai glyphs one file weight lighter than CSS so mixed Geist/Kanit text feels balanced.
    { path: "./fonts/Kanit-Regular.ttf", weight: "400" },
    { path: "./fonts/Kanit-Regular.ttf", weight: "500" },
    { path: "./fonts/Kanit-Medium.ttf", weight: "600" },
    { path: "./fonts/Kanit-SemiBold.ttf", weight: "700" },
  ],
  variable: "--font-kanit",
  display: "swap",
  preload: false,
});

export const metadata: Metadata = {
  metadataBase: new URL("https://charntrip.vercel.app"),
  title: "Charntrip — plan your trip, day by day",
  applicationName: "Charntrip",
  description: "Plan each day. Keep bookings and costs together.",
  openGraph: {
    title: "Charntrip — plan your trip, day by day",
    description: "Plan each day. Keep bookings and costs together.",
    siteName: "Charntrip",
    type: "website",
    images: [
      {
        url: "/kamakura-coast-og.jpg",
        type: "image/jpeg",
        width: 1200,
        height: 630,
        alt: "A train traveling along the Kamakura coast in Japan",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Charntrip — plan your trip, day by day",
    description: "Plan each day. Keep bookings and costs together.",
    images: ["/kamakura-coast-og.jpg"],
  },
};

// The document language is set from the request, including on the 404 page.
export const instant = false;

export const viewport: Viewport = { viewportFit: "cover", themeColor: "#faf9f6" };

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const language = (await cookies()).get("language")?.value === "th" ? "th" : "en";
  return (
      <html lang={language} className={`${geistSans.variable} ${kanit.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col"><ToastProvider thai={language === "th"}>{children}</ToastProvider></body>
    </html>
  );
}
