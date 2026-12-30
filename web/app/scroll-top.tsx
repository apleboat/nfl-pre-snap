"use client";

import { usePathname } from "next/navigation";
import { useEffect, useLayoutEffect, useRef } from "react";

/**
 * A refreshed page and a followed link start at the top. Left alone, browsers put a refreshed page back where it was, and
 * Next.js keeps the position when a link opens the same page. The Back button still returns to where the visitor was.
 */
export default function ScrollTop() {
  const pathname = usePathname();
  const followed = useRef(false);

  useEffect(() => {
    function onClick(event: MouseEvent) {
      followed.current = false;
      const link = event.target instanceof Element ? event.target.closest("a") : null;
      if (!link || link.target || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      // The Back button needs this. It stays off after a refresh until now, because the browser retries as the page grows.
      history.scrollRestoration = "auto";
      if (link.origin !== location.origin || link.hash) return;
      if (link.pathname === location.pathname) window.scrollTo(0, 0);
      else followed.current = true;
    }
    const onBack = () => { followed.current = false; };
    // Browsers read this before the refreshed page can run any code, so the old page sets it on its way out.
    const onLeave = () => { history.scrollRestoration = "manual"; };
    const onReturn = (event: PageTransitionEvent) => { if (event.persisted) history.scrollRestoration = "auto"; };
    // Before Next.js handles the click and changes the address.
    document.addEventListener("click", onClick, true);
    window.addEventListener("popstate", onBack);
    window.addEventListener("pagehide", onLeave);
    window.addEventListener("pageshow", onReturn);
    return () => {
      document.removeEventListener("click", onClick, true);
      window.removeEventListener("popstate", onBack);
      window.removeEventListener("pagehide", onLeave);
      window.removeEventListener("pageshow", onReturn);
    };
  }, []);

  useLayoutEffect(() => {
    if (followed.current) window.scrollTo(0, 0);
    followed.current = false;
  }, [pathname]);

  return null;
}
