"use client";

import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useState } from "react";

const slides = [
  {
    eyebrow: "S.P Jwellers",
    title: <>Jewels for your <em>forever</em> moments</>,
    copy: "Explore considered pieces for celebrations, milestones and everyday wear.",
    image: "https://images.unsplash.com/photo-1617038220319-276d3cfab638?auto=format&fit=crop&w=1400&q=88",
    alt: "Gold jewellery arranged for a collection portrait",
  },
  {
    eyebrow: "Made to be remembered",
    title: <>A little meaning, <em>every day</em></>,
    copy: "Browse the current collection and find a piece that feels like your own.",
    image: "https://images.unsplash.com/photo-1599643478518-a784e5dc4c8f?auto=format&fit=crop&w=1400&q=88",
    alt: "A necklace photographed against a soft neutral background",
  },
  {
    eyebrow: "The wedding edit",
    title: <>For the moments <em>that matter</em></>,
    copy: "Discover jewellery ideas for your celebration, then ask the shop to confirm each detail.",
    image: "https://images.unsplash.com/photo-1535632066927-ab7c9ab60908?auto=format&fit=crop&w=1400&q=88",
    alt: "Gold earrings photographed in warm light",
  },
];

export function HeroCarousel() {
  const [active, setActive] = useState(0);
  const slide = slides[active];
  const move = (offset: number) => setActive((current) => (current + offset + slides.length) % slides.length);

  return <section className="hero-carousel" aria-roledescription="carousel" aria-label="Featured jewellery">
    <div className="hero-copy" key={`copy-${active}`}>
      <div className="eyebrow">{slide.eyebrow}</div>
      <h1>{slide.title}</h1>
      <p>{slide.copy}</p>
      <Link className="primary-btn" href={active === 2 ? "/collections/wedding" : "/catalogue"}>Explore the collection</Link>
      <div className="hero-controls">
        <button type="button" aria-label="Previous featured slide" onClick={() => move(-1)}><ChevronLeft size={18}/></button>
        <div className="hero-dots" aria-label={`Slide ${active + 1} of ${slides.length}`}>
          {slides.map((entry, index) => <button key={entry.eyebrow} type="button" aria-label={`Show slide ${index + 1}`} aria-current={index === active} onClick={() => setActive(index)}/>)}
        </div>
        <button type="button" aria-label="Next featured slide" onClick={() => move(1)}><ChevronRight size={18}/></button>
        <span>{String(active + 1).padStart(2, "0")} / {String(slides.length).padStart(2, "0")}</span>
      </div>
    </div>
    <div className="hero-image" key={`image-${active}`}><img src={slide.image} alt={slide.alt}/></div>
  </section>;
}
