import type { Metadata, Viewport } from "next";
import { JetBrains_Mono, Plus_Jakarta_Sans } from "next/font/google";
import "driver.js/dist/driver.css";
import "./globals.css";

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-jakarta",
  display: "swap",
});

const mono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-ledger-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "AndesCorp | Business Dashboard",
  description: "AndesCorp sales, operations, people and finance performance dashboard.",
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#0a0b0b" },
    { media: "(prefers-color-scheme: dark)", color: "#0a0b0b" },
  ],
};

// Sets the colour theme before first paint so the page never flashes the wrong mode.
// The Magic Bento look is dark-first: dark unless the viewer chose light.
const themeScript = `(function(){try{var s=localStorage.getItem("dashboard-theme");document.documentElement.dataset.theme=s==="light"?"light":"dark";}catch(e){document.documentElement.dataset.theme="dark";}})();`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${jakarta.variable} ${mono.variable} h-full antialiased`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="min-h-full">{children}</body>
    </html>
  );
}
