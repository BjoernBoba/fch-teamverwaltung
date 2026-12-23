import type { Metadata } from "next";
import { Inter, Oswald } from "next/font/google";
import "./globals.css";

// Fließtext-Schrift: Inter – klar und gut lesbar
const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

// Überschriften-Schrift: Oswald – kondensiert, bold, sportlich (wie auf fc08homburg.de)
const oswald = Oswald({
  variable: "--font-oswald",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

export const metadata: Metadata = {
  title: "FCH Teamverwaltung",
  description: "Jugendteam-Verwaltung FC 08 Homburg",
};

// Root-Layout: umhüllt alle Seiten – nur HTML-Grundstruktur, kein Navigation
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="de" className={`${inter.variable} ${oswald.variable} h-full antialiased`}>
      <body className="min-h-full">{children}</body>
    </html>
  );
}
