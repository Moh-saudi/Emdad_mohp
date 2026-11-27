import type { Metadata } from "next";
import { Cairo, Tajawal } from "next/font/google";
import "./globals.css";

const cairo = Cairo({
  subsets: ["arabic", "latin"],
  weight: ["600", "700"],
  variable: "--font-cairo",
});

const tajawal = Tajawal({
  subsets: ["arabic", "latin"],
  weight: ["400", "500", "700"],
  variable: "--font-tajawal",
});

const SITE_TITLE =
  "المنظومة الموازية لمتابعة طلبات الإمداد وأذون التسليم المسعرة والمدفوعات | وزارة الصحة والسكان";
const SITE_DESCRIPTION =
  "المنظومة الموازية لمتابعة طلبات الإمداد وأذون التسليم المسعرة والمدفوعات — وزارة الصحة والسكان";

export const metadata: Metadata = {
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_SITE_URL || "https://emdad-pi.vercel.app"
  ),
  title: {
    default: SITE_TITLE,
    template: "%s | منظومة إمداد — وزارة الصحة والسكان",
  },
  description: SITE_DESCRIPTION,
  applicationName: "منظومة إمداد",
  icons: {
    icon: [{ url: "/mohp-logo.jpg", type: "image/jpeg" }],
    shortcut: "/mohp-logo.jpg",
    apple: "/mohp-logo.jpg",
  },
  openGraph: {
    type: "website",
    locale: "ar_EG",
    siteName: "منظومة إمداد — وزارة الصحة والسكان",
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    images: [
      {
        url: "/mohp-logo.jpg",
        width: 512,
        height: 512,
        alt: "شعار وزارة الصحة والسكان — منظومة إمداد",
      },
    ],
  },
  twitter: {
    card: "summary",
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    images: ["/mohp-logo.jpg"],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ar" dir="rtl" className={`${cairo.variable} ${tajawal.variable}`}>
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
