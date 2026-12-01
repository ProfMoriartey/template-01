import { Story } from "@/components/sections/story/Story";
import { Services } from "@/components/sections/services/Services";
import { FrameWall } from "@/components/sections/frames/FrameWall";
import { Manifesto } from "@/components/sections/manifesto/Manifesto";
import { Footer } from "@/components/site/Footer";

export default function Home() {
  return (
    <>
      <main id="main">
        <Story />
        <Services />
        <FrameWall />
        <Manifesto />
      </main>
      <Footer />
    </>
  );
}
