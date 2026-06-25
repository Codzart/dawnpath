import type { Metadata } from "next";
import { Inter, Fraunces, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import { Toaster } from "@/components/ui/toaster";
import { LocaleProvider } from "@/components/dawn/locale-provider";

const inter = Inter({
  variable: "--font-sans-stack",
  subsets: ["latin"],
  display: "swap",
});

const fraunces = Fraunces({
  variable: "--font-serif-stack",
  subsets: ["latin"],
  display: "swap",
  axes: ["opsz", "SOFT"],
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-mono-stack",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "DAWNPATH.SOLAR — Pre-dawn Intelligence for Solar Opportunity Discovery",
  description:
    "DawnPath reveals the solar path hidden in your property — across roofs, glass, parking, and land. Public-data-assisted, confidence-scored, prepared for expert review.",
  keywords: [
    "solar",
    "property intelligence",
    "commercial solar",
    "warehouse solar",
    "residential solar",
    "solar opportunity",
    "lead routing",
    "DawnPath",
  ],
  authors: [{ name: "DawnPath.Solar" }],
  icons: {
    icon: "/logo.svg",
  },
  openGraph: {
    title: "DAWNPATH.SOLAR",
    description: "Pre-dawn intelligence. First-light clarity. A new path to solar value.",
    siteName: "DAWNPATH.SOLAR",
    type: "website",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning className="dark">
      <body
        className={`${inter.variable} ${fraunces.variable} ${jetbrainsMono.variable} antialiased`}
      >
        <LocaleProvider>
          {children}
          <Toaster />
        </LocaleProvider>
      </body>
    </html>
  );
}
