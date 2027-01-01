import type { MetadataRoute } from "next";
import { siteUrl } from "./requests";

/** Search engines can read every page, but not the routes that send requests to the engine. */
export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", allow: "/", disallow: "/api/" }, sitemap: `${siteUrl}/sitemap.xml` };
}
