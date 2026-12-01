import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { findCare, site } from "@/content/site";
import { CareHero } from "@/components/care/CareHero";
import { CareSteps } from "@/components/care/CareSteps";
import { CareFaq, CareFit, CareRelated } from "@/components/care/CareDetails";
import { Footer } from "@/components/site/Footer";

/** One page per exam or surgery in site.care.items, built at build time. */
export function generateStaticParams() {
  return site.care.items.map((c) => ({ slug: c.slug }));
}

export async function generateMetadata({ params }: PageProps<"/care/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const c = findCare(slug);
  if (!c) return {};
  return { title: `${c.name} · ${site.name}`, description: c.intro };
}

/** The URL is read inside a Suspense boundary, as Next asks, so the page's shell never waits on it. */
export default function CarePage({ params }: PageProps<"/care/[slug]">) {
  return (
    <Suspense fallback={<main id="main" />}>
      <CareContent params={params} />
    </Suspense>
  );
}

async function CareContent({ params }: { params: PageProps<"/care/[slug]">["params"] }) {
  const { slug } = await params;
  const item = findCare(slug);
  if (!item) notFound();
  return (
    <>
      <main id="main">
        <CareHero item={item} />
        <CareSteps item={item} />
        <CareFit item={item} />
        <CareFaq item={item} />
        <CareRelated item={item} />
      </main>
      <Footer />
    </>
  );
}
