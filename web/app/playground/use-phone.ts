import { useSyncExternalStore } from "react";

/** The same width as the phone layouts in the CSS. */
const query = "(max-width: 760px)";

function subscribe(onChange: () => void) {
  const media = matchMedia(query);
  media.addEventListener("change", onChange);
  return () => media.removeEventListener("change", onChange);
}

/** Whether the page has its phone layout, which has different controls and shows one part of a result at a time. */
export const usePhone = () => useSyncExternalStore(subscribe, () => matchMedia(query).matches, () => false);
