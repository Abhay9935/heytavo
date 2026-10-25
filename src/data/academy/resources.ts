export interface LearningResource {
  resourceTitle: string;
  author: string;
  sourceUrl: string;
  license: string;
  licenseUrl: string;
  language: string;
  topic: string;
  description: string;
  usage: "external-link" | "original";
}
export const learningResources: LearningResource[] = [
  {
    resourceTitle: "GNU C Language Introduction and Reference Manual",
    author: "Richard Stallman and the GNU Project",
    sourceUrl:
      "https://www.gnu.org/software/c-intro-and-ref/manual/c-intro-and-ref.html",
    license:
      "GNU Free Documentation License 1.3 or later; source-specific invariant sections may apply",
    licenseUrl: "https://www.gnu.org/licenses/fdl-1.3.html",
    language: "C",
    topic: "C language and memory",
    description:
      "External reference only. DevMentor lessons and examples are independently authored; this manual is not redistributed.",
    usage: "external-link",
  },
  {
    resourceTitle: "GCC documentation",
    author: "Free Software Foundation / GCC contributors",
    sourceUrl: "https://gcc.gnu.org/onlinedocs/",
    license: "GNU Free Documentation License; consult the selected manual",
    licenseUrl: "https://gcc.gnu.org/onlinedocs/gcc/Copying.html",
    language: "C / C++",
    topic: "Compiler flags and diagnostics",
    description: "Official compiler documentation, linked rather than copied.",
    usage: "external-link",
  },
  {
    resourceTitle: "cppreference C language reference",
    author: "cppreference contributors",
    sourceUrl: "https://en.cppreference.com/w/c",
    license: "CC BY-SA 3.0 and GNU FDL; external reference only",
    licenseUrl: "https://en.cppreference.com/w/Cppreference:Copyright",
    language: "C",
    topic: "Types, standard library and undefined behavior",
    description:
      "Check language/library contracts and version support against the reference.",
    usage: "external-link",
  },
  {
    resourceTitle: "cppreference C++ reference",
    author: "cppreference contributors",
    sourceUrl: "https://en.cppreference.com/w/cpp",
    license: "CC BY-SA 3.0 and GNU FDL; external reference only",
    licenseUrl: "https://en.cppreference.com/w/Cppreference:Copyright",
    language: "C++",
    topic: "C++17 language, STL and ownership",
    description:
      "Reference for precise contracts. No articles, premium courses or book files are imported.",
    usage: "external-link",
  },
  {
    resourceTitle: "C++ Core Guidelines",
    author: "Bjarne Stroustrup, Herb Sutter and contributors",
    sourceUrl: "https://isocpp.github.io/CppCoreGuidelines/CppCoreGuidelines",
    license: "MIT (code) / Creative Commons Attribution 4.0 (text)",
    licenseUrl:
      "https://github.com/isocpp/CppCoreGuidelines/blob/master/LICENSE",
    language: "C++",
    topic: "Resource safety and interface design",
    description:
      "External guidance on RAII, ownership, interfaces and safer C++.",
    usage: "external-link",
  },
  {
    resourceTitle: "Web Content Accessibility Guidelines 2.2",
    author: "W3C",
    sourceUrl: "https://www.w3.org/TR/WCAG22/",
    license: "W3C document license; external reference only",
    licenseUrl: "https://www.w3.org/copyright/document-license/",
    language: "UI/UX",
    topic: "Accessibility",
    description:
      "Authoritative reference for accessibility criteria; no W3C document is redistributed.",
    usage: "external-link",
  },
  {
    resourceTitle:
      "Original DevMentor native-programming lessons and design concepts",
    author: "DevMentor AI project",
    sourceUrl: "https://github.com/Abhay9935/devmentor-ai",
    license:
      "CC BY 4.0 for newly authored educational text, examples and original design concepts",
    licenseUrl: "https://creativecommons.org/licenses/by/4.0/",
    language: "C / C++ / UI/UX",
    topic: "Learning and original design exploration",
    description:
      "Independent examples, explanations and schematic design concepts created for this project. Third-party references keep their own licenses.",
    usage: "original",
  },
];
export const resourcesFor = (language: string) =>
  learningResources.filter(
    (r) => r.language.includes(language) || r.usage === "original",
  );
