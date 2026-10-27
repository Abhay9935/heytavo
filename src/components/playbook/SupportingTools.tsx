import React from "react";
import type { ImplementationArea } from "../../project/implementationGuide";
export function SupportingTools({
  area,
  frontend,
  backend,
  database,
}: {
  area: ImplementationArea;
  frontend?: string;
  backend?: string;
  database?: string;
}) {
  const rows: Array<[string, string, string, string]> =
    area === "uiux"
      ? [
          [
            "Figma",
            "https://www.figma.com/",
            "Wireframes, reusable screen components and handoff.",
            "Before frontend implementation; verify available AI features in your plan.",
          ],
          [
            "Penpot",
            "https://penpot.app/",
            "Open-source design systems and inspectable layouts.",
            "When open-source/self-hosted design is a requirement.",
          ],
        ]
      : area === "frontend"
        ? frontend === "flutter"
          ? [
              [
                "Flutter DevTools",
                "https://docs.flutter.dev/tools/devtools",
                "Widget inspection and performance analysis.",
                "While implementing and testing screens.",
              ],
            ]
          : frontend === "sveltekit"
            ? [
                [
                  "Svelte DevTools",
                  "https://svelte.dev/docs",
                  "Inspect reactive components and state boundaries.",
                  "During SvelteKit implementation.",
                ],
              ]
            : frontend === "astro"
              ? [
                  [
                    "Astro Dev Toolbar",
                    "https://docs.astro.build/en/guides/dev-toolbar/",
                    "Inspect islands and accessibility in the actual Astro app.",
                    "During frontend iteration.",
                  ],
                ]
              : [
                  [
                    "Lucide",
                    "https://lucide.dev/",
                    "Consistent labeled icons.",
                    "While building shared controls.",
                  ],
                  [
                    "React Hook Form",
                    "https://react-hook-form.com/",
                    "Manage complex React form state and validation.",
                    "Only if React forms need more than simple local state.",
                  ],
                  [
                    "Motion",
                    "https://motion.dev/",
                    "Optional interaction animation.",
                    "After functionality works; respect reduced motion.",
                  ],
                ]
        : area === "backend" || area === "integrations"
          ? [
              [
                "Bruno",
                "https://www.usebruno.com/",
                "Versioned API requests and assertions.",
                "After the request/response contract is defined.",
              ],
              [
                backend === "fastapi" ? "Pydantic" : "Zod",
                backend === "fastapi"
                  ? "https://docs.pydantic.dev/"
                  : "https://zod.dev/",
                "Bound and validate typed request/response contracts.",
                "Before any side effect.",
              ],
              [
                "Sentry",
                "https://sentry.io/",
                "Correlate runtime failures with releases.",
                "Before production; redact private input.",
              ],
            ]
          : area === "testing"
            ? [
                [
                  "axe-core",
                  "https://github.com/dequelabs/axe-core",
                  "Automated accessibility checks; pair with keyboard and screen-reader review.",
                  "Alongside component/E2E checks.",
                ],
                [
                  "Lighthouse",
                  "https://developer.chrome.com/docs/lighthouse/",
                  "Performance and accessibility audits.",
                  "On representative builds and critical pages.",
                ],
                [
                  "k6",
                  "https://grafana.com/docs/k6/latest/",
                  "Load-test a bounded critical API operation.",
                  "When traffic/concurrency requirements justify it.",
                ],
                [
                  "Bruno",
                  "https://www.usebruno.com/",
                  "Repeatable API request/response assertions.",
                  "When the product has APIs.",
                ],
              ]
            : area === "security"
              ? [
                  [
                    "OWASP ZAP",
                    "https://www.zaproxy.org/",
                    "Runtime web/API security checks.",
                    "Against a test environment you are authorized to scan.",
                  ],
                  [
                    "GitHub secret scanning",
                    "https://docs.github.com/code-security/secret-scanning",
                    "Detect accidentally committed credentials.",
                    "In repository and CI workflows; rotate any exposed credential.",
                  ],
                ]
              : area === "database" && database === "firestore"
                ? [
                    [
                      "Firebase Emulator Suite",
                      "https://firebase.google.com/docs/emulator-suite",
                      "Validate Firestore queries and access-rule denial locally.",
                      "Before publishing rules or indexes.",
                    ],
                  ]
                : area === "database" && database === "mongodb"
                  ? [
                      [
                        "MongoDB Compass",
                        "https://www.mongodb.com/products/tools/compass",
                        "Inspect document schemas, queries and indexes.",
                        "With sanitized test records and least-privilege access.",
                      ],
                    ]
                  : area === "database"
                    ? [
                        [
                          "Database console / query planner",
                          "https://www.postgresql.org/docs/current/using-explain.html",
                          "Inspect queries and indexes in the selected engine; PostgreSQL EXPLAIN applies only to SQL/PostgreSQL choices.",
                          "After you know the actual read patterns.",
                        ],
                      ]
                    : area === "deployment"
                      ? [
                          [
                            "GitHub Actions",
                            "https://docs.github.com/actions",
                            "Automate reproducible checks and controlled releases.",
                            "Before publishing.",
                          ],
                          [
                            "OpenTelemetry",
                            "https://opentelemetry.io/",
                            "Instrument traces, metrics and logs.",
                            "When the application needs correlated production telemetry.",
                          ],
                        ]
                      : area === "authentication"
                        ? [
                            [
                              "OWASP authentication guidance",
                              "https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html",
                              "Review session and recovery controls beyond the provider UI.",
                              "Before exposing private data.",
                            ],
                          ]
                        : [
                            [
                              "Promptfoo",
                              "https://www.promptfoo.dev/",
                              "Evaluate prompts and model outputs against representative cases.",
                              "Before switching model/provider or changing the output contract.",
                            ],
                          ];
  return (
    <div className="implementation-grid">
      {rows.map(([name, url, job, when]) => (
        <article className="product-card" key={name}>
          <h3>
            <a href={url} target="_blank" rel="noreferrer">
              {name} ↗
            </a>
          </h3>
          <p>
            <strong>Use it for:</strong> {job}
          </p>
          <p>
            <strong>When:</strong> {when}
          </p>
        </article>
      ))}
    </div>
  );
}
