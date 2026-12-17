'use client';

import { useEffect } from 'react';

const JQUERY_SCRIPT = '/js/jquery-3.2.0.min.js';
const PLUGIN_SCRIPTS = [
  '/js/owl.carousel.min.js',
  '/js/jquery.counterup.min.js',
  '/js/countdown.js',
  '/js/jquery.magnific-popup.min.js',
  '/js/jquery.fancybox.min.js',
  '/js/jquery.meanmenu.js',
  '/js/jquery.nivo.slider.pack.js',
  '/js/jquery.scrollUp.js',
  '/js/jquery.mixitup.min.js',
  '/js/jquery.waypoints.min.js',
  '/js/jquery-ui.js',
  '/js/bootstrap.min.js',
];
const FINAL_SCRIPTS = [
  '/js/theme.js',
  '/js/fix-preloader.js',
];

export default function LegacyScripts() {
  useEffect(() => {
    let cancelled = false;

    const loadScript = (src: string) =>
      new Promise<void>((resolve) => {
        if (document.querySelector(`script[src="${src}"]`)) {
          resolve();
          return;
        }

        const script = document.createElement('script');
        script.src = src;
        script.async = false;
        script.onload = () => resolve();
        script.onerror = () => {
          console.error(`Failed to load legacy script: ${src}`);
          resolve();
        };
        document.body.appendChild(script);
      });

    const load = async () => {
      await loadScript(JQUERY_SCRIPT);
      if (cancelled) return;

      await Promise.all(PLUGIN_SCRIPTS.map(loadScript));
      if (cancelled) return;

      for (const src of FINAL_SCRIPTS) await loadScript(src);

      const hidePreloader = () => {
        if (cancelled) return;
        const preloader = document.getElementById('preloader');
        if (!preloader) return;

        preloader.classList.add('preloader-hidden');
        window.setTimeout(() => preloader.remove(), 500);
      };

      if (document.readyState === 'complete') {
        window.setTimeout(hidePreloader, 100);
      } else {
        window.addEventListener('load', hidePreloader, { once: true });
      }
    };

    let startTimer: number | undefined;
    const triggerLoad = () => {
      startTimer = window.setTimeout(() => {
        if (!cancelled) load();
      }, 300);
    };

    if (document.readyState === 'complete') {
      triggerLoad();
    } else {
      window.addEventListener('load', triggerLoad, { once: true });
    }

    return () => {
      cancelled = true;
      window.removeEventListener('load', triggerLoad);
      if (startTimer !== undefined) window.clearTimeout(startTimer);
    };
  }, []);

  return null;
}
