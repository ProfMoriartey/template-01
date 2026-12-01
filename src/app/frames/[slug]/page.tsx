import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { findFrame, site } from "@/content/site";
import { FrameHero } from "@/components/product/FrameHero";
import { SizeDiagram } from "@/components/product/SizeDiagram";
import { FrameGallery, FrameStory, LensOptions, RelatedFrames } from "@/components/product/FrameDetails";
import { Footer } from "@/components/site/Footer";

/** One page per frame in site.frames.items, built at build time. */
export function generateStaticParams() {
  return site.frames.items.map((f) => ({ slug: f.slug }));
}

export async function generateMetadata({ params }: PageProps<"/frames/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const f = findFrame(slug);
  if (!f) return {};
  return { title: `${f.name} by ${f.maker} · ${site.name}`, description: f.intro };
}

/** The URL is read inside a Suspense boundary, as Next asks, so the page's shell never waits on it. */
export default function FramePage({ params }: PageProps<"/frames/[slug]">) {
  return (
    <Suspense fallback={<main id="main" />}>
      <FrameContent params={params} />
    </Suspense>
  );
}

async function FrameContent({ params }: { params: PageProps<"/frames/[slug]">["params"] }) {
  const { slug } = await params;
  const frame = findFrame(slug);
  if (!frame) notFound();
  return (
    <>
      <main id="main">
        <FrameHero frame={frame} />
        <FrameStory frame={frame} />
        <SizeDiagram frame={frame} />
        <LensOptions />
        <FrameGallery frame={frame} />
        <RelatedFrames frame={frame} />
      </main>
      <Footer />
    </>
  );
}
