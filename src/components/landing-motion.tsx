"use client";

import { useEffect } from "react";

export function LandingMotion() {
  useEffect(() => {
    const section = document.getElementById("cara-belajar");
    if (!section || !window.IntersectionObserver) return;

    const motionPreference = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (motionPreference.matches) return;

    section.dataset.motion = "pending";
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        section.dataset.motion = "visible";
        observer.disconnect();
      },
      { threshold: 0.25 },
    );
    observer.observe(section);

    const onPreferenceChange = () => {
      if (!motionPreference.matches) return;
      delete section.dataset.motion;
      observer.disconnect();
    };
    motionPreference.addEventListener("change", onPreferenceChange);
    return () => {
      observer.disconnect();
      motionPreference.removeEventListener("change", onPreferenceChange);
    };
  }, []);

  return null;
}
