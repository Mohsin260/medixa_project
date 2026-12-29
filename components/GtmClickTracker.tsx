'use client';

import { useEffect } from 'react';
import { sendGTMEvent } from '@next/third-parties/google';

export function GtmClickTracker() {
  useEffect(() => {
    const handleClick = (event: MouseEvent) => {
      const target = event.target as HTMLElement | null;
      if (!target) return;

      const pagePath = window.location.pathname;
      const button = target.closest(
        'button, input[type="submit"], input[type="button"], [role="button"], a.btn',
      ) as HTMLElement | null;

      if (button) {
        const text = (
          button.innerText ||
          (button as HTMLInputElement).value ||
          button.getAttribute('aria-label') ||
          button.getAttribute('title') ||
          ''
        )
          .trim()
          .slice(0, 100);

        sendGTMEvent({
          event: 'button_click',
          button_id: button.id || '',
          button_text: text,
          button_classes: typeof button.className === 'string' ? button.className : '',
          page_path: pagePath,
        });
        return;
      }

      const link = target.closest('a') as HTMLAnchorElement | null;
      const clickText = (
        link?.innerText ||
        target.innerText ||
        link?.getAttribute('aria-label') ||
        target.getAttribute('aria-label') ||
        ''
      )
        .trim()
        .slice(0, 100);

      sendGTMEvent({
        event: 'page_click',
        click_id: link?.id || target.id || '',
        click_text: clickText,
        click_url: link?.href || '',
        click_tag: (link || target).tagName.toLowerCase(),
        page_path: pagePath,
      });
    };

    document.addEventListener('click', handleClick, { capture: true });
    return () => document.removeEventListener('click', handleClick, { capture: true });
  }, []);

  return null;
}
