import { defineConfig } from "astro/config";

export default defineConfig({
  site: "https://nazimcanislam.github.io",
  base: "/byte-diet",
  i18n: {
    defaultLocale: "en",
    locales: ["en", "tr"],
    routing: {
      prefixDefaultLocale: false,
    },
  },
});
