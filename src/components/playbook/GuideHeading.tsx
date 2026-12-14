import SpotlightCard from "../bits/SpotlightCard";
import type { ReactNode } from "react";
import {
  Blocks, BookOpen, BrainCircuit, Cable, Database, Fingerprint, FlaskConical,
  LayoutTemplate, Monitor, Rocket, Server, ShieldCheck, Wrench,
} from "lucide-react";
import type { ImplementationArea } from "../../project/implementationGuide";

const guideMarks = {
  uiux: [LayoutTemplate, "#ea86c9"],
  frontend: [Monitor, "#9586ff"],
  backend: [Server, "#7eafff"],
  database: [Database, "#45d3bd"],
  authentication: [Fingerprint, "#fbac5d"],
  ai: [BrainCircuit, "#b181ff"],
  integrations: [Cable, "#58c7e6"],
  testing: [FlaskConical, "#87ce78"],
  security: [ShieldCheck, "#4acebd"],
  deployment: [Rocket, "#ff8b88"],
  playbook: [BookOpen, "#978aff"],
  tools: [Wrench, "#66b4ff"],
  feature: [Blocks, "#b181ff"],
} as const;

export function GuideHeading({
  area, title, label, embedded, children, aside,
}: {
  area: ImplementationArea | "feature" | "tools" | "playbook";
  title: string;
  label: string;
  embedded?: boolean;
  children: ReactNode;
  aside?: ReactNode;
}) {
  const [Icon, color] = guideMarks[area];
  const Heading = embedded ? "h3" : "h1";
  return (
    <header className="product-header">
      <SpotlightCard
        className="product-hero"
        spotlightColor={color}
        intensity={0.13}
        style={{ "--module-color": color } as React.CSSProperties}
      >
        <div className="product-intro">
          <div className="product-heading">
            <span className="product-mark" aria-hidden="true"><Icon size={26} /></span>
            <div>
              <span className="product-kicker">{label}</span>
              <Heading>{title}</Heading>
            </div>
          </div>
          {children}
        </div>
        {aside}
      </SpotlightCard>
    </header>
  );
}
