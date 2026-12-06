"use client";

import { useEffect } from "react";

export function LandingMotion() {
  useEffect(() => {
    const header = document.querySelector<HTMLElement>(".sticky-nav-bar");
    const updateScroll = () => {
      if (!header) return;
      if (window.scrollY > 12) header.dataset.scrolled = "true";
      else delete header.dataset.scrolled;
    };
    updateScroll();
    window.addEventListener("scroll", updateScroll, { passive: true });

    const targets = ["program", "cara-belajar"]
      .map((id) => document.getElementById(id))
      .concat(Array.from(document.querySelectorAll<HTMLElement>(".contact-section")))
      .filter((el): el is HTMLElement => Boolean(el));

    const motionPreference = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (motionPreference.matches || !window.IntersectionObserver) {
      return () => window.removeEventListener("scroll", updateScroll);
    }

    const revealIfInView = (el: HTMLElement) => {
      const rect = el.getBoundingClientRect();
      return rect.top < window.innerHeight * 0.92;
    };

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          (entry.target as HTMLElement).dataset.motion = "visible";
          observer.unobserve(entry.target);
        }
      },
      { threshold: 0.16, rootMargin: "0px 0px -40px 0px" },
    );

    for (const el of targets) {
      if (revealIfInView(el)) {
        el.dataset.motion = "visible";
      } else {
        el.dataset.motion = "pending";
        observer.observe(el);
      }
    }

    const onPreferenceChange = () => {
      if (!motionPreference.matches) return;
      for (const el of targets) delete el.dataset.motion;
      observer.disconnect();
    };
    motionPreference.addEventListener("change", onPreferenceChange);

    return () => {
      window.removeEventListener("scroll", updateScroll);
      observer.disconnect();
      motionPreference.removeEventListener("change", onPreferenceChange);
    };
  }, []);

  return null;
}
