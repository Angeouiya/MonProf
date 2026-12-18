import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import "./competence-interface.css";
import { Toaster as SonnerToaster } from "@/components/ui/sonner";
import { DeferredPwaInstallPrompt } from "@/components/shared/deferred-pwa-install-prompt";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
  display: "swap",
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
  display: "swap",
});

function resolveMetadataBase() {
  try {
    return new URL("https://competence.ci");
  } catch {
    return new URL("https://competence.ci");
  }
}

export const metadata: Metadata = {
  metadataBase: resolveMetadataBase(),
  applicationName: "Compétence",
  title: { default: "Compétence · Cours particuliers et formations en Côte d’Ivoire", template: "%s · Compétence" },
  description:
    "Cours particuliers et formations professionnelles en Côte d’Ivoire. Notre équipe vous accompagne à domicile ou en ligne.",
  keywords: [
    "cours à domicile",
    "Côte d'Ivoire",
    "professeur",
    "répétiteur",
    "cours en ligne",
    "Abidjan",
    "Compétence",
  ],
  authors: [{ name: "Compétence" }],
  manifest: "/manifest.webmanifest",
  icons: {
    icon: [
      { url: "/images/brand/competence-icon-192-safe.png", sizes: "192x192", type: "image/png" },
      { url: "/images/brand/competence-icon-512-safe.png", sizes: "512x512", type: "image/png" },
    ],
    shortcut: "/images/brand/competence-icon-192-safe.png",
    apple: "/images/brand/competence-apple-touch-icon.png",
  },
  appleWebApp: {
    capable: true,
    title: "Compétence",
    statusBarStyle: "default",
  },
  formatDetection: {
    telephone: false,
    email: false,
    address: false,
  },
  category: "education",
  openGraph: {
    title: "Compétence · Cours et formations en Côte d’Ivoire",
    description:
      "Choisissez votre parcours et vos créneaux. Notre équipe organise vos cours à domicile ou en ligne.",
    siteName: "Compétence",
    type: "website",
    locale: "fr_CI",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#17395E",
  colorScheme: "light",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="fr" className={`${geistSans.variable} ${geistMono.variable}`} suppressHydrationWarning>
      <body
        className="font-sans antialiased bg-background text-foreground"
      >
        {children}
        <DeferredPwaInstallPrompt />
        <SonnerToaster position="top-right" richColors />
      </body>
    </html>
  );
}
