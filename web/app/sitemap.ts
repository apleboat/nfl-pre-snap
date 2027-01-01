import type { MetadataRoute } from "next";
import { content } from "./docs/content";
import { siteUrl } from "./requests";

const pages = ["/", "/playground", "/get-key", "/faq", "/roadmap", "/terms", "/privacy", "/data-credits"];

/** Every public page. The docs add theirs by themselves. */
export default function sitemap(): MetadataRoute.Sitemap {
  return [...pages, ...Object.keys(content)].map((path) => ({ url: new URL(path, siteUrl).href }));
}
