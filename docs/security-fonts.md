# Self-hosted fonts

The two existing families and variable weights are unchanged: Plus Jakarta Sans and JetBrains Mono. Latin and Latin Extended normal-style WOFF2 files are copied byte-for-byte from these Fontsource packages, not fetched at runtime:

| Package | Version | npm distribution integrity |
| --- | --- | --- |
| `@fontsource-variable/plus-jakarta-sans` | 5.3.0 | `sha512-/l/4r0yyWK9JzAlmA0LiYgGgmJe/Gswt4jTJEzr5QhJfwMbvJZDmYWyW0M4X7yCK69BajMVlV/Lx8g7WDc1+sw==` |
| `@fontsource-variable/jetbrains-mono` | 5.3.0 | `sha512-F32xpS2NsGYoQi2ADSkKTgpJj7ozajsGgDJ8woTnqjmIB+dxDIqImjl4pXZVEExu8UFZ2ndhmX18EBS/hdz3Lw==` |

Both use the SIL Open Font License 1.1. Their original copyright/license texts accompany the files under `src/assets/fonts`. CSS retains the existing family names; the font binaries are unmodified. Fontsource is the distribution source; the original typeface copyright remains with the respective authors listed in those licenses.

`src/fonts.css` contains the upstream Unicode ranges and `font-display: swap`. Vite fingerprints the files into `/assets`, where immutable caching is appropriate. No new runtime or production npm dependency is added. The former Google Fonts stylesheet/preconnect links are removed, so no fabricated SRI value or permissive external font origin is needed.
