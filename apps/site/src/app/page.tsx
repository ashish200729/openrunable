import { Hero } from '../components/sections/Hero';
import { Principles } from '../components/sections/Principles';
import { Products } from '../components/sections/Products';
import { SiteFooter } from '../components/sections/SiteFooter';
import { SiteHeader } from '../components/sections/SiteHeader';
import { Status } from '../components/sections/Status';

export default function HomePage() {
  return (
    <>
      <SiteHeader />
      <main id="main" tabIndex={-1} className="focus-visible:outline-none">
        <Hero />
        <Products />
        <Status />
        <Principles />
      </main>
      <SiteFooter />
    </>
  );
}
