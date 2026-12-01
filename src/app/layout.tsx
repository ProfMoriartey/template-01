import type { Metadata, Viewport } from "next";
import { Archivo, IBM_Plex_Mono } from "next/font/google";
import { site } from "@/content/site";
import { SmoothScroll } from "@/components/motion/SmoothScroll";
import { Header } from "@/components/site/Header";
import { Cursor } from "@/components/site/Cursor";
import "./globals.css";

const display = Archivo({ variable: "--font-archivo", subsets: ["latin"], axes: ["wdth"] });
const mono = IBM_Plex_Mono({ variable: "--font-plex-mono", subsets: ["latin"], weight: ["400", "500"] });

export const metadata: Metadata = {
  title: `${site.name} · ${site.tagline}`,
  description: site.description,
};

export const viewport: Viewport = { themeColor: "#0c1226" };

/**
 * Runs before paint:
 * - data-js: CSS may hide things that animate in (without JavaScript everything is simply shown)
 * - data-static: reduced motion; pinned scenes lay out as plain blocks
 * - if scripts have not started after 5 s, everything is shown as with reduced motion
 */
const PRE_PAINT = `(function(){var d=document.documentElement;d.dataset.js="";
if(matchMedia("(prefers-reduced-motion: reduce)").matches)d.dataset.static="";
if(matchMedia("(hover: hover) and (pointer: fine)").matches)d.dataset.cursor="";
setTimeout(function(){if(!("ready" in d.dataset))d.dataset.static=""},5000)})()`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${display.variable} ${mono.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: PRE_PAINT }} />
      </head>
      <body>
        <a className="skip-link" href="#services">
          Skip to content
        </a>
        <SmoothScroll>
          <Header />
          {children}
          <Cursor />
        </SmoothScroll>
      </body>
    </html>
  );
}
