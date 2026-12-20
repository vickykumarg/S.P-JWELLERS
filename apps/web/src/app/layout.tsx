
import type { Metadata } from "next";
import { Cormorant_Garamond, Inter } from "next/font/google";
import { StorefrontProvider } from "@/components/storefront-context";
import "./globals.css";

const cormorant = Cormorant_Garamond({
  subsets: ["latin"],
  variable: "--font-serif",
  weight: ["500", "600"],
});

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-sans",
});

export const metadata: Metadata = {
  title: "S.P Jwellers — Jewellery",
  description:
    "Explore jewellery and contact S.P Jwellers for product and custom design enquiries.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${cormorant.variable} ${inter.variable}`}>
      <body>
        <StorefrontProvider>{children}</StorefrontProvider>
      </body>
    </html>
  );
}
