import { Hero } from '../components/sections/Hero';
import { Products } from '../components/sections/Products';
import { Principles } from '../components/sections/Principles';
import { SiteFooter } from '../components/sections/SiteFooter';

export default function HomePage() {
  return (
    <main>
      <Hero />
      <Products />
      <Principles />
      <SiteFooter />
    </main>
  );
}
