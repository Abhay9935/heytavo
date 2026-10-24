import {
  AIToolGuide,
  ApiEndpoint,
  Blueprint,
  DbRelationship,
  ExperienceLevel,
  GeneratedPrompt,
  Project,
  RoutePage,
  SecurityGuideline,
  TargetPlatform,
  TechStackPreference,
  TestCaseItem,
} from '../types/blueprint';

export function generateCustomBlueprint(
  title: string,
  appIdea: string,
  experienceLevel: ExperienceLevel,
  targetPlatform: TargetPlatform,
  techStackPreference: TechStackPreference
): Project {
  const cleanTitle = title.trim() || 'My Next Big Project';
  const idea = appIdea.trim() || 'A modern web application built for seamless user productivity.';

  const isFullstack = targetPlatform === 'fullstack_saas' || targetPlatform === 'web_app';
  const stackLabel =
    techStackPreference === 'react_vite_tailwind'
      ? 'React 19 + Vite + Tailwind CSS'
      : techStackPreference === 'nextjs_supabase'
      ? 'Next.js 15 (App Router) + Supabase'
      : techStackPreference === 'mern_stack'
      ? 'React + Node Express + MongoDB'
      : 'React + Python FastAPI';

  const backendName =
    techStackPreference === 'python_fastapi_react'
      ? 'Python FastAPI'
      : techStackPreference === 'mern_stack'
      ? 'Express.js + Mongoose'
      : 'Node.js Express / Serverless';

  const dbName =
    techStackPreference === 'mern_stack'
      ? 'MongoDB'
      : 'PostgreSQL (Supabase)';

  const blueprint: Blueprint = {
    overview: {
      tagline: `Modern ${targetPlatform.replace('_', ' ')} solution for beginner builders`,
      summary: `Tailored architecture blueprint for "${cleanTitle}". Designed to keep complexity minimal while enforcing production best practices, clean schemas, and guided AI prompts.`,
      targetUser: 'End users seeking high speed and intuitive workflow without excessive configuration.',
      complexityScore: experienceLevel === 'absolute_beginner' ? 'Beginner-Friendly' : 'Moderate',
      estimatedDevDays: experienceLevel === 'absolute_beginner' ? 21 : 14,
      recommendedStack: {
        frontend: stackLabel,
        backend: backendName,
        database: dbName,
        styling: 'Tailwind CSS (utility-first system)',
        auth: 'Supabase Auth or OAuth 2.0 with JWT tokens'
      },
      keyArchitectureHighlights: [
        'Modular component tree with decoupled state and presentation',
        'Normalized relational data schema with foreign keys',
        'Strict type contracts between frontend clients and REST API endpoints',
        'Zero-trust security practices for environment variables and query params'
      ],
      mentorNoteForBeginner: `Remember: Build the thinnest vertical slice first! Get one single button on the screen to talk to one API route and save one record in your database before adding complex styling or secondary tabs.`
    },
    pages: [
      {
        id: 'page_home',
        name: 'Landing & Feature Showcase',
        path: '/',
        type: 'public',
        purpose: `Introduces ${cleanTitle} to new visitors with a direct value statement and instant interactive preview.`,
        userGoal: 'Understand why this app solves their problem in 10 seconds or less.',
        keyComponents: ['Hero Value Proposition', 'Feature Grid with Visual Mockups', 'Pricing or Getting Started Section', 'Primary CTA'],
        beginnerTrap: 'Writing endless paragraphs of text. Use concise headlines and visual feature cards.',
        wireframeHints: ['Single-row 3-zone top bar', 'Split hero: Value prop on left, product preview on right', 'Clean footer with links']
      },
      {
        id: 'page_auth',
        name: 'Authentication (Sign Up / Sign In)',
        path: '/auth',
        type: 'public',
        purpose: 'Allows users to register securely and authenticate via email or OAuth provider.',
        userGoal: 'Quickly get access without complex form validation hurdles.',
        keyComponents: ['Email & Password Form', 'Google OAuth Button', 'Forgot Password Flow', 'Validation Feedback Banners'],
        beginnerTrap: 'Trying to store plain text passwords in your database. Always use a managed auth provider or bcrypt with salt.',
        wireframeHints: ['Centered focused card container', 'Tab switcher between Log In and Register']
      },
      {
        id: 'page_dashboard',
        name: 'Main App Dashboard',
        path: '/app',
        type: 'protected',
        purpose: 'The central hub where users see their primary active items, recent activity, and create new records.',
        userGoal: 'See the most critical numbers and take their primary daily action.',
        keyComponents: ['Summary Metric Cards', 'Active Records Table / Grid', 'Quick Action Modal Button', 'Search & Filter Input'],
        beginnerTrap: 'Putting every possible action on the dashboard. Keep secondary options in a sidebar or profile subpage.',
        wireframeHints: ['Left navigation sidebar (240px)', 'Top search and profile bar', 'Main scrollable viewport with grid cards']
      },
      {
        id: 'page_creator',
        name: 'Create / Edit Workflow Form',
        path: '/app/new',
        type: 'protected',
        purpose: 'Interactive form to input new items, configure parameters, or upload content.',
        userGoal: 'Quickly input information with helpful inline guidance and instant feedback.',
        keyComponents: ['Multi-field Form with validation', 'Live Real-time Preview', 'Save & Cancel Action Buttons', 'Draft Auto-save Alert'],
        beginnerTrap: 'Losing user input on accidental page refresh. Implement local storage draft saving.',
        wireframeHints: ['2-column layout: Form fields on left, live visual preview on right']
      },
      {
        id: 'page_settings',
        name: 'Account & Preferences',
        path: '/app/settings',
        type: 'protected',
        purpose: 'Manage user profile, notification preferences, API keys, and account deletion.',
        userGoal: 'Customize personal settings and verify billing or subscription state.',
        keyComponents: ['Profile Details Section', 'Notification Toggles', 'API Keys Generator', 'Danger Zone (Delete Account)'],
        beginnerTrap: 'Allowing account deletion without a two-step confirmation modal.',
        wireframeHints: ['Left secondary tab list (Profile, Security, Billing)', 'Right settings panel']
      }
    ],
    frontend: {
      recommendedFramework: stackLabel,
      rationale: 'Clean developer ergonomics, fast build times, and zero unnecessary runtime bloat for beginner developers.',
      stateManagementTool: 'Zustand + React Query',
      stateRationale: 'Separate server cache (React Query) from client UI state (Zustand). Simple, boilerplate-free, and typed.',
      folderStructure: [
        'src/',
        '├── assets/          # SVG icons and visual assets',
        '├── components/      # Reusable components',
        '│   ├── ui/          # Buttons, inputs, modals',
        '│   ├── layout/      # Sidebar, Header, Breadcrumbs',
        '│   └── features/    # Domain-specific components',
        '├── hooks/           # Custom data fetching hooks',
        '├── lib/             # Supabase / API client wrappers',
        '├── pages/           # Screen views',
        '├── types/           # TypeScript contracts',
        '└── App.tsx          # Main entry route provider'
      ],
      componentTree: [
        {
          id: 'c_root',
          name: 'App Root',
          type: 'layout',
          description: 'Root router and global state context providers',
          children: [
            {
              id: 'c_layout',
              name: 'AppLayout',
              type: 'layout',
              description: 'Persistent sidebar, header breadcrumbs, and main viewport',
              children: [
                { id: 'c_side', name: 'SidebarNav', type: 'widget', description: 'Navigation links and active project indicator' },
                { id: 'c_main', name: 'MainContentArea', type: 'page', description: 'Active screen component' }
              ]
            }
          ]
        }
      ],
      starterHooks: [
        { name: 'useAppStore()', purpose: 'Manages client UI state like sidebar toggle and active filter' },
        { name: 'useUserData()', purpose: 'Fetches current authenticated profile with cache invalidation' },
        { name: 'useToastFeedback()', purpose: 'Dispatches lightweight notifications for actions (saved, deleted, copied)' }
      ]
    },
    backend: {
      architectureType: 'REST API',
      backendFramework: backendName,
      authStrategy: 'JSON Web Token (JWT) Bearer tokens with HTTP-only cookies',
      corsPolicy: 'CORS whitelist locked down to the frontend production and localhost dev origins.',
      endpoints: [
        {
          id: 'ep_list',
          method: 'GET',
          path: '/api/v1/items',
          summary: 'Retrieves user items with search and pagination support.',
          authRequired: true,
          responsePayload: '{\n  "data": [{ "id": "itm_1", "title": "First item", "createdAt": "2026-10-22" }],\n  "total": 1\n}',
          commonErrors: ['401: Unauthorized - Invalid session token']
        },
        {
          id: 'ep_create',
          method: 'POST',
          path: '/api/v1/items',
          summary: 'Creates a new record with validation.',
          authRequired: true,
          requestPayload: '{\n  "title": "New item title",\n  "description": "Item details",\n  "status": "active"\n}',
          responsePayload: '{\n  "success": true,\n  "itemId": "itm_2"\n}',
          commonErrors: ['400: Title is required and must be between 3 and 100 characters']
        },
        {
          id: 'ep_delete',
          method: 'DELETE',
          path: '/api/v1/items/:id',
          summary: 'Soft-deletes or removes an item owned by the user.',
          authRequired: true,
          responsePayload: '{\n  "success": true\n}',
          commonErrors: ['404: Item not found or not owned by user']
        }
      ],
      businessLogicServices: [
        { name: 'ValidationService', responsibility: 'Validates payloads using Zod schemas before touching database' },
        { name: 'AuditLogService', responsibility: 'Records timestamp and user ID for critical actions' }
      ]
    },
    database: {
      databaseEngine: dbName.includes('Mongo') ? 'MongoDB' : 'PostgreSQL (Supabase)',
      databaseRationale: 'Reliable ACID compliance, clear foreign key constraints, and built-in row security.',
      tables: [
        {
          id: 'tbl_users',
          name: 'users',
          description: 'User accounts and profile metadata.',
          fields: [
            { name: 'id', type: 'UUID', isPrimary: true, description: 'Primary key' },
            { name: 'email', type: 'VARCHAR(255)', description: 'Unique user email' },
            { name: 'name', type: 'VARCHAR(100)', description: 'Full display name' },
            { name: 'created_at', type: 'TIMESTAMPTZ', description: 'Registration timestamp' }
          ],
          sampleRow: { id: 'u_101', email: 'alex@example.com', name: 'Alex Rivera', created_at: '2026-10-22T00:00:00Z' }
        },
        {
          id: 'tbl_items',
          name: 'items',
          description: 'Core records created and managed within the application.',
          fields: [
            { name: 'id', type: 'UUID', isPrimary: true, description: 'Unique record ID' },
            { name: 'user_id', type: 'UUID', isForeign: true, description: 'Owner ID references users.id' },
            { name: 'title', type: 'VARCHAR(200)', description: 'Item title or summary' },
            { name: 'description', type: 'TEXT', isNullable: true, description: 'Detailed markdown or text' },
            { name: 'status', type: 'VARCHAR(30)', description: 'active | archived | draft' },
            { name: 'created_at', type: 'TIMESTAMPTZ', description: 'Creation date' }
          ],
          sampleRow: { id: 'itm_501', user_id: 'u_101', title: 'Launch MVP Feature', status: 'active', created_at: '2026-10-22T04:00:00Z' }
        }
      ],
      relationships: [
        { fromTable: 'items', fromField: 'user_id', toTable: 'users', toField: 'id', type: '1:N' }
      ],
      sqlSchemaPreview: `-- Database Schema for ${cleanTitle}
CREATE TABLE users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email VARCHAR(255) NOT NULL UNIQUE,
  name VARCHAR(100) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title VARCHAR(200) NOT NULL,
  description TEXT,
  status VARCHAR(30) NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'archived', 'draft')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_items_user_status ON items(user_id, status);`
    },
    uiux: {
      colorPalette: [
        { role: 'Brand Core', hex: '#6366F1', label: 'Indigo Prime', tailwindClass: 'bg-indigo-600', usage: 'Primary action buttons, active indicators' },
        { role: 'Canvas Slate', hex: '#090D16', label: 'Dark Obsidian', tailwindClass: 'bg-slate-950', usage: '60% dominant background' },
        { role: 'Card Surface', hex: '#131B2E', label: 'Deep Blue-Slate', tailwindClass: 'bg-slate-900', usage: 'Containers and navigation bars' },
        { role: 'Hairline Divider', hex: '#1E293B', label: 'Slate Hairline', tailwindClass: 'border-slate-800', usage: '1px clean boundaries' },
        { role: 'Success Emerald', hex: '#10B981', label: 'Emerald Mint', tailwindClass: 'text-emerald-500', usage: 'Success confirmations and active status' }
      ],
      typography: {
        headingFont: 'Plus Jakarta Sans',
        bodyFont: 'Plus Jakarta Sans',
        codeFont: 'JetBrains Mono',
        scaleNotes: 'Headings use SemiBold 600 with clean line-height. Numbers use tabular figures.'
      },
      designRulesForBeginners: [
        'Use generous padding: inner container padding should be at least 16px to 24px',
        'Avoid random colors: stick to 1 accent color, 1 surface color, and 1 text color',
        'Always provide empty states with a direct call to action when lists are empty'
      ],
      accessibilityChecklist: [
        'Maintain minimum 4.5:1 color contrast ratio',
        'All interactive elements navigable via keyboard (Tab, Enter, Space)',
        'Form inputs paired with explicit label elements'
      ]
    },
    aiTools: [
      {
        id: 'tool_ai_studio',
        name: 'Google AI Studio',
        category: 'ui_scaffolding',
        badge: 'Best for Rapid Prototyping',
        bestFor: 'Turning a product idea into a working Mentor AI-powered web prototype and iterating on UI flows quickly.',
        beginnerFriendliness: 5,
        pricingInfo: 'Free-tier access is available for supported Mentor AI models and quotas.',
        howToStart: [
          'Open Google AI Studio and create a Build project.',
          'Describe the users, pages, data, and desired interactions.',
          'Prototype with mock data before connecting production services.'
        ],
        beginnerPromptTips: 'Describe the exact screens, user flow, states, and data instead of asking for a generic website.',
        recommendedWorkflowOrder: 1
      },
      {
        id: 'tool_antigravity',
        name: 'Google Antigravity IDE',
        category: 'code_editor',
        badge: 'Best for Codebase Engineering',
        bestFor: 'Editing a real multi-file codebase, debugging, refactoring, and running build/type checks.',
        beginnerFriendliness: 5,
        pricingInfo: 'Availability and quotas depend on the Google account and current product plan.',
        howToStart: [
          'Open the generated project folder in Antigravity IDE.',
          'Ask the agent to inspect before editing.',
          'Make one scoped change at a time and run lint/build after changes.'
        ],
        beginnerPromptTips: 'Include what must not change, which existing behavior must be preserved, and how the agent should verify its work.',
        recommendedWorkflowOrder: 2
      },
      {
        id: 'tool_gemini',
        name: 'Mentor AI',
        category: 'chat_reasoning',
        badge: 'Best for Planning & Explanations',
        bestFor: 'Product architecture, beginner explanations, debugging analysis, test planning, and security-review reasoning.',
        beginnerFriendliness: 5,
        pricingInfo: 'Use the Mentor AI surface/model available to your Google account and quota.',
        howToStart: [
          'Describe the project and the exact decision you need help with.',
          'Ask for a structured answer or JSON when another tool will consume the output.',
          'Use a separate review prompt after implementation.'
        ],
        beginnerPromptTips: 'Ask for the smallest practical architecture and require plain-English explanations for every technical recommendation.',
        recommendedWorkflowOrder: 3
      },
      {
        id: 'tool_firebase',
        name: 'Firebase',
        category: 'backend_platform',
        badge: 'Best for Auth, Data & Hosting',
        bestFor: 'Google Sign-In, Cloud Firestore, Security Rules, App Check, and web hosting integration.',
        beginnerFriendliness: 5,
        pricingInfo: 'The Spark plan provides no-cost quotas for many Firebase services; some capabilities require billing.',
        howToStart: [
          'Create or select a Firebase project.',
          'Enable Authentication and Cloud Firestore.',
          'Deploy restrictive Security Rules before production.'
        ],
        beginnerPromptTips: 'Ask the coding agent to separate public Firebase web config from server-only secrets and to enforce ownership in Security Rules.',
        recommendedWorkflowOrder: 4
      }
    ],
    promptGenerator: [
      {
        id: 'gen_p1',
        category: 'Project Scaffolding',
        targetTool: 'Google Antigravity IDE',
        title: `Initialize Scaffolding for ${cleanTitle}`,
        contextSummary: 'Sets up a clean project structure and design system in the real codebase.',
        promptContent: `I am building ${cleanTitle}: ${idea}\nTech stack: ${stackLabel}.\nInspect the current repository first. Then create a clean feature-oriented structure, reusable layout components, typed interfaces, responsive states, and accessible navigation. Preserve working features and run type/build checks after editing.`
      },
      {
        id: 'gen_p2',
        category: 'Database & Schema',
        targetTool: 'Mentor AI',
        title: 'Design Firebase Data Model & Access Rules',
        contextSummary: 'Plans Cloud Firestore collections, ownership fields, indexes, and authorization rules.',
        promptContent: `Act as a Firebase data architect for ${cleanTitle}. The product idea is: "${idea}". Design the smallest Cloud Firestore data model that supports the required user flows. Include collections, field types, document ownership, required composite indexes, Firebase Authentication assumptions, Security Rules logic, and example documents. Explain each decision for a beginner.`
      },
      {
        id: 'gen_p3',
        category: 'UI Component',
        targetTool: 'Google AI Studio',
        title: 'Prototype Responsive Dashboard Experience',
        contextSummary: 'Generates a beginner-friendly responsive dashboard flow before deeper codebase work.',
        promptContent: `Prototype a responsive dashboard for ${cleanTitle}. Use clear hierarchy, mobile-first cards, accessible controls, loading/empty/error states, and a direct primary action. Use mock data only and do not add backend logic yet. Keep the visual system consistent and suitable for a developer tool.`
      }
    ],
    roadmap: [
      {
        id: 'r_phase_1',
        phaseNumber: 1,
        phaseName: 'Foundation & UI Prototype',
        summary: 'Set up repo, install dependencies, and build the visual screens with mock state.',
        estimatedHoursTotal: 10,
        tasks: [
          {
            id: 'rt_1',
            title: 'Create repository and configure Vite + Tailwind',
            description: 'Set up fonts, icon package, and build toolchain.',
            estimatedHours: 2,
            completed: true,
            criticalBeginnerPitfall: 'Overcomplicating the setup with 10 unnecessary npm libraries.',
            deliverable: 'Running dev server on port 3000.'
          },
          {
            id: 'rt_2',
            title: 'Build responsive landing page and layout sidebar',
            description: 'Create the primary visual navigation and mock dashboard.',
            estimatedHours: 4,
            completed: false,
            criticalBeginnerPitfall: 'Ignoring mobile screen sizes until the end.',
            deliverable: 'Working navigation between primary views.'
          },
          {
            id: 'rt_3',
            title: 'Define TypeScript interfaces for data models',
            description: 'Write type contracts for all resources.',
            estimatedHours: 2,
            completed: false,
            criticalBeginnerPitfall: 'Using any types instead of strict types.',
            deliverable: 'types.ts file with complete interfaces.'
          }
        ]
      },
      {
        id: 'r_phase_2',
        phaseNumber: 2,
        phaseName: 'Database & CRUD Operations',
        summary: 'Establish PostgreSQL tables, connect API handlers, and execute create/read/update/delete.',
        estimatedHoursTotal: 14,
        tasks: [
          {
            id: 'rt_4',
            title: 'Provision database and run initial schema migration',
            description: 'Execute SQL DDL commands in database studio.',
            estimatedHours: 3,
            completed: false,
            criticalBeginnerPitfall: 'Not setting up foreign keys, leading to orphaned rows.',
            deliverable: 'Verified database tables with seed data.'
          },
          {
            id: 'rt_5',
            title: 'Build API endpoints for item creation and retrieval',
            description: 'Connect REST routes with Zod request validation.',
            estimatedHours: 6,
            completed: false,
            criticalBeginnerPitfall: 'Skipping backend validation and trusting frontend data.',
            deliverable: 'Tested GET and POST endpoints.'
          }
        ]
      },
      {
        id: 'r_phase_3',
        phaseNumber: 3,
        phaseName: 'Authentication & Security',
        summary: 'Lock down routes, enforce JWT sessions, and enable Row Level Security.',
        estimatedHoursTotal: 10,
        tasks: [
          {
            id: 'rt_6',
            title: 'Integrate user authentication and session state',
            description: 'Implement signup, login, and protected route wrappers.',
            estimatedHours: 5,
            completed: false,
            criticalBeginnerPitfall: 'Exposing secret server keys in frontend client code.',
            deliverable: 'Working login with persisted session.'
          },
          {
            id: 'rt_7',
            title: 'Activate Row-Level Security on all database tables',
            description: 'Ensure users can only query their own records.',
            estimatedHours: 5,
            completed: false,
            criticalBeginnerPitfall: 'Forgetting to test unauthorized access between two accounts.',
            deliverable: 'Verified multi-tenant security barrier.'
          }
        ]
      },
      {
        id: 'r_phase_4',
        phaseNumber: 4,
        phaseName: 'Deployment & Launch',
        summary: 'Deploy the production app to Google Cloud Run or Firebase Hosting, configure the domain, and run smoke tests.',
        estimatedHoursTotal: 8,
        tasks: [
          {
            id: 'rt_8',
            title: 'Deploy to Google Cloud Run and configure production environment variables',
            description: 'Build the client and Node API service, then deploy the production service to Google Cloud Run.',
            estimatedHours: 3,
            completed: false,
            criticalBeginnerPitfall: 'Deploying with hardcoded localhost API URLs.',
            deliverable: 'Live production URL with SSL certificate.'
          },
          {
            id: 'rt_9',
            title: 'Perform pre-launch smoke testing checklist',
            description: 'Verify all user flows on desktop and mobile browsers.',
            estimatedHours: 3,
            completed: false,
            criticalBeginnerPitfall: 'Skipping testing on an actual mobile device.',
            deliverable: 'Passing smoke tests across all flows.'
          }
        ]
      }
    ],
    security: [
      {
        id: 'sec_auth_tokens',
        category: 'Authentication',
        title: 'Store JWT Tokens in HTTP-Only Cookies',
        doThis: 'Use secure, HTTP-only, SameSite=Lax cookies to store user session tokens.',
        neverDoThis: 'Storing sensitive auth tokens in localStorage where malicious scripts can read them.',
        codeGood: `// In backend cookie response:
res.cookie('session_token', token, {
  httpOnly: true, // Prevents JavaScript from reading token
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'lax',
  maxAge: 7 * 24 * 60 * 60 * 1000 // 7 days
});`,
        codeBad: `// ❌ DANGEROUS: Any XSS vulnerability will steal this token!
localStorage.setItem('auth_token', token);`,
        explanation: 'Tokens in localStorage can be stolen by any third-party script or npm dependency. HTTP-only cookies are inaccessible to JavaScript.'
      },
      {
        id: 'sec_validation',
        category: 'Database Safety',
        title: 'Validate All Input with Zod before Database Calls',
        doThis: 'Parse and strip unexpected fields from every incoming request payload.',
        neverDoThis: 'Directly passing req.body into database insert queries.',
        codeGood: `const ItemInputSchema = z.object({
  title: z.string().min(2).max(100),
  description: z.string().max(1000).optional(),
});

const safeData = ItemInputSchema.parse(req.body);
await db.items.create({ data: safeData });`,
        codeBad: `// ❌ DANGEROUS: Attacker can inject unwanted fields like "is_admin: true"
await db.items.create({ data: req.body });`,
        explanation: 'Mass assignment vulnerabilities occur when attackers send extra keys in JSON bodies that get saved directly to the database.'
      }
    ],
    testing: [
      {
        id: 't_smoke_1',
        title: 'User Creation & First Item Smoke Test',
        type: 'Manual Smoke Test',
        steps: [
          '1. Navigate to /auth and create a new account.',
          '2. Navigate to Dashboard and verify the empty state appears.',
          '3. Click "Create Item", enter title "Test Item 1", and submit.',
          '4. Verify the new item appears immediately in the table.'
        ],
        expectedResult: 'Record is created without console errors and persists after page refresh.'
      },
      {
        id: 't_unit_1',
        title: 'Input Validation Boundary Unit Tests',
        type: 'Unit Test (Vitest)',
        steps: [
          'Test empty strings for item title.',
          'Test strings over maximum character limit.',
          'Test malicious script tags in input.'
        ],
        expectedResult: 'Validation schema rejects invalid inputs and accepts clean data.',
        codeSample: `import { describe, it, expect } from 'vitest';

describe('Item Schema', () => {
  it('rejects empty title', () => {
    const res = validateItem({ title: '' });
    expect(res.isValid).toBe(false);
  });
});`
      }
    ],
    deployment: {
      primaryPlatform: {
        id: 'p_cloud_run',
        name: 'Google Cloud Run',
        category: 'Frontend',
        recommendedTier: 'Cloud Run free-tier eligible usage',
        cost: '$0 / month',
        setupSteps: [
          'Push code to GitHub repository.',
          'Deploy the source or container to Google Cloud Run.',
          'Configure server environment variables and Secret Manager references in Cloud Run.',
          'Deploy and verify build output.'
        ],
        envVarsRequired: ['VITE_API_URL', 'VITE_APP_ENV'],
        bestPractices: [
          'Use Git branches for staging previews.',
          'Never commit .env files with secrets.'
        ]
      },
      databasePlatform: {
        id: 'p_firestore',
        name: 'Cloud Firestore',
        category: 'Database',
        recommendedTier: 'Free Tier',
        cost: '$0 / month',
        setupSteps: [
          'Create or select a Firebase project in Firebase Console.',
          'Create the required Firestore collections through the application or Firebase Console.',
          'Add the Firebase Web App configuration to VITE_FIREBASE_* environment variables.'
        ],
        envVarsRequired: ['VITE_FIREBASE_PROJECT_ID', 'VITE_FIREBASE_API_KEY'],
        bestPractices: [
          'Deploy restrictive Firestore Security Rules.',
          'Keep firestore.rules and index configuration in version control.'
        ]
      },
      domainAndDnsGuide: [
        'Buy a domain name (.dev, .io, or .com).',
        'Map the custom domain through Cloud Run/Firebase Hosting and follow the DNS records Google provides.',
        'Verify SSL certificate is automatically generated.'
      ],
      preLaunchChecklist: [
        'Check console for unresolved warnings.',
        'Verify responsive layouts on mobile viewport.',
        'Verify 404 page works for unknown routes.',
        'Confirm API rate limits are enabled.'
      ]
    }
  };

  return {
    id: `proj_${Date.now()}`,
    title: cleanTitle,
    appIdea: idea,
    experienceLevel,
    targetPlatform,
    techStackPreference,
    createdAt: new Date().toISOString().split('T')[0],
    blueprint
  };
}

const normalizePageType = (value: unknown, index: number): RoutePage['type'] => {
  const normalized = String(value || '').toLowerCase();
  if (normalized === 'public' || normalized === 'protected' || normalized === 'admin' || normalized === 'modal') return normalized;
  return index === 0 ? 'public' : 'protected';
};

const normalizeMethod = (value: unknown): ApiEndpoint['method'] => {
  const normalized = String(value || 'GET').toUpperCase();
  return ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'].includes(normalized)
    ? normalized as ApiEndpoint['method']
    : 'GET';
};

const normalizeRelationshipType = (value: unknown): DbRelationship['type'] => {
  const normalized = String(value || '').toUpperCase().replace(/\s+/g, '');
  if (normalized === '1:1') return '1:1';
  if (normalized === 'N:M' || normalized === 'M:N') return 'N:M';
  return '1:N';
};

const normalizeToolCategory = (value: unknown): AIToolGuide['category'] => {
  const text = String(value || '').toLowerCase();
  if (text.includes('firebase') || text.includes('backend') || text.includes('data')) return 'backend_platform';
  if (text.includes('code') || text.includes('ide') || text.includes('engineer')) return 'code_editor';
  if (text.includes('ui') || text.includes('prototype') || text.includes('scaffold')) return 'ui_scaffolding';
  return 'chat_reasoning';
};

const normalizePromptCategory = (value: unknown): GeneratedPrompt['category'] => {
  const text = String(value || '').toLowerCase();
  if (text.includes('ui')) return 'UI Component';
  if (text.includes('database') || text.includes('schema')) return 'Database & Schema';
  if (text.includes('api') || text.includes('route')) return 'API Route';
  if (text.includes('debug') || text.includes('error')) return 'Debugging & Errors';
  return 'Project Scaffolding';
};

const normalizeSecurityCategory = (value: unknown): SecurityGuideline['category'] => {
  const text = String(value || '').toLowerCase();
  if (text.includes('environment') || text.includes('secret') || text.includes('key')) return 'Environment Variables';
  if (text.includes('database') || text.includes('firestore') || text.includes('authorization')) return 'Database Safety';
  if (text.includes('xss') || text.includes('sanit')) return 'XSS & Sanitation';
  if (text.includes('cors') || text.includes('rate')) return 'CORS & Rate Limiting';
  return 'Authentication';
};

const normalizeTestType = (value: unknown): TestCaseItem['type'] => {
  const text = String(value || '').toLowerCase();
  if (text.includes('unit')) return 'Unit Test (Vitest)';
  if (text.includes('api') || text.includes('curl') || text.includes('fetch')) return 'API Test (Curl/Fetch)';
  if (text.includes('edge')) return 'Edge Case';
  return 'Manual Smoke Test';
};

const safeStringList = (value: unknown, fallback: string[] = []): string[] => {
  if (!Array.isArray(value)) return fallback;
  const cleaned = value
    .filter((item) => item !== null && item !== undefined && ['string', 'number', 'boolean'].includes(typeof item))
    .map((item) => String(item).trim())
    .filter(Boolean);
  return cleaned.length ? cleaned : fallback;
};

const safeStarterHooks = (value: unknown): Array<{ name: string; purpose: string }> => {
  if (!Array.isArray(value)) return [];
  return value
    .filter((item: any) => item && typeof item === 'object')
    .map((item: any, index: number) => ({
      name: String(item.name || `useProjectHook${index + 1}`),
      purpose: String(item.purpose || 'Project-specific reusable state or data helper'),
    }));
};

const safeColorPalette = (value: unknown) => {
  if (!Array.isArray(value)) return [];
  return value
    .filter((item: any) => item && typeof item === 'object')
    .map((item: any, index: number) => ({
      role: String(item.role || `Color ${index + 1}`),
      hex: String(item.hex || '#6366f1'),
      label: String(item.label || item.role || `Color ${index + 1}`),
      tailwindClass: String(item.tailwindClass || 'bg-indigo-500'),
      usage: String(item.usage || 'Project interface color'),
    }));
};

const buildCompactGeminiContext = (gemini: any) => ({
  targetUsers: safeStringList(gemini?.targetUsers),
  coreFeatures: safeStringList(gemini?.coreFeatures),
  frontend: {
    routes: safeStringList(gemini?.frontend?.routes),
    components: safeStringList(gemini?.frontend?.components),
    validation: safeStringList(gemini?.frontend?.validation),
    stateManagement: safeStringList(gemini?.frontend?.stateManagement),
  },
  backend: {
    responsibilities: safeStringList(gemini?.backend?.responsibilities),
    serverFunctions: safeStringList(gemini?.backend?.serverFunctions),
    integrations: safeStringList(gemini?.backend?.integrations),
    errorHandling: safeStringList(gemini?.backend?.errorHandling),
  },
  uiux: {
    layout: safeStringList(gemini?.uiux?.layout),
    components: safeStringList(gemini?.uiux?.components),
    responsiveRequirements: safeStringList(gemini?.uiux?.responsiveRequirements),
  },
});

/**
 * Transforms validated Mentor AI structured JSON response into a complete Blueprint object
 * while maintaining Google tool recommendations and beginner-friendly advice.
 */
export function transformGeminiResponseToBlueprint(
  gemini: any,
  meta: {
    title: string;
    idea: string;
    experienceLevel: ExperienceLevel;
    targetPlatform: TargetPlatform;
    techStackPreference: TechStackPreference;
  }
): Blueprint {
  const pages = Array.isArray(gemini.pages)
    ? gemini.pages.filter((p: any) => p && typeof p === 'object').map((p: any, idx: number) => ({
        id: p.id || `page_${idx + 1}`,
        name: String(p.name || `Page ${idx + 1}`),
        path: String(p.path || `/${String(p.name || `page-${idx + 1}`).toLowerCase().replace(/\s+/g, '-')}`),
        type: normalizePageType(p.type, idx),
        purpose: String(p.purpose || 'User workflow page'),
        userGoal: String(p.userGoal || p.purpose || 'Complete page objectives'),
        whoUsesIt: p.whoUsesIt ? String(p.whoUsesIt) : undefined,
        dataNeeded: safeStringList(p.dataNeeded),
        actionsAvailable: safeStringList(p.actionsAvailable),
        keyComponents: safeStringList(p.keyComponents),
        beginnerTrap: String(p.beginnerTrap || 'Handle loading, empty, validation, and failure states for this route.'),
        wireframeHints: safeStringList(p.wireframeHints),
      }))
    : [];

  const tables = Array.isArray(gemini.database?.collections)
    ? gemini.database.collections.filter((col: any) => col && typeof col === 'object').map((col: any, idx: number) => ({
        id: `table_${idx + 1}`,
        name: String(col.name || `collection_${idx + 1}`),
        description: String(col.description || 'Firestore document collection'),
        fields: Array.isArray(col.fields)
          ? col.fields.filter((f: any) => f && typeof f === 'object').map((f: any, fieldIndex: number) => ({
              name: String(f.name || `field_${fieldIndex + 1}`),
              type: String(f.type || 'string'),
              isPrimary: Boolean(f.isPrimary),
              isForeign: Boolean(f.isForeign),
              description: String(f.description || ''),
            }))
          : [
              { name: 'id', type: 'string', isPrimary: true, description: 'Document ID' },
              { name: 'ownerId', type: 'string', isForeign: true, description: 'User owner UID' },
            ],
        sampleRow: col.sampleDocument || { id: 'sample_1', createdAt: new Date().toISOString() },
      }))
    : [];

  const relationships = Array.isArray(gemini.database?.relationships)
    ? gemini.database.relationships.filter((rel: any) => rel && typeof rel === 'object').map((rel: any) => ({
        fromTable: String(String(rel.from || '').split('.')[0] || 'projects'),
        fromField: String(String(rel.from || '').split('.')[1] || 'ownerId'),
        toTable: String(String(rel.to || '').split('.')[0] || 'users'),
        toField: String(String(rel.to || '').split('.')[1] || 'uid'),
        type: normalizeRelationshipType(rel.type),
      }))
    : [];

  const endpoints = Array.isArray(gemini.backend?.apis)
    ? gemini.backend.apis.filter((api: any) => api && typeof api === 'object').map((api: any, idx: number) => ({
        id: api.id || `api_${idx + 1}`,
        method: normalizeMethod(api.method),
        path: String(api.path || `/api/v1/resource_${idx + 1}`),
        summary: String(api.summary || 'REST API endpoint'),
        authRequired: Boolean(api.authRequired !== false),
        requestPayload: api.requestPayload ? String(api.requestPayload) : undefined,
        responsePayload: String(api.responsePayload || '{ "success": true }'),
        commonErrors: safeStringList(api.commonErrors, ['401 Unauthorized', '400 Bad Request']),
      }))
    : [];

  const aiTools = Array.isArray(gemini.aiTools)
    ? gemini.aiTools.filter((t: any) => t && typeof t === 'object').map((t: any, idx: number) => ({
        id: `tool_${idx + 1}`,
        name: String(t.name || t.googleTool || 'Mentor AI 3.8 Flash'),
        category: normalizeToolCategory(t.category || t.googleTool || t.name),
        badge: t.googleTool ? `Google: ${t.googleTool}` : 'Google AI Recommended',
        bestFor: String(t.whyNeeded || t.whatItIs || 'Rapid application development'),
        beginnerFriendliness: Math.max(1, Math.min(5, Number(t.beginnerFriendliness) || 5)) as 1 | 2 | 3 | 4 | 5,
        pricingInfo: 'Free tier available in Google AI Studio / Firebase',
        howToStart: [
          `Open ${t.googleTool || 'Google AI Studio'}`,
          `Implement: ${t.whatShouldBeBuilt || 'Core functionality'}`,
          `Test with Antigravity IDE and Chrome DevTools`,
        ],
        beginnerPromptTips: `Ask: "Explain step by step how to build this with minimal code: ${t.whatShouldBeBuilt || 'feature'}"`,
        recommendedWorkflowOrder: idx + 1,
      }))
    : [];

  const promptGenerator = Array.isArray(gemini.prompts)
    ? gemini.prompts.filter((p: any) => p && typeof p === 'object').map((p: any, idx: number) => ({
        id: p.id || `prompt_${idx + 1}`,
        category: normalizePromptCategory(p.category),
        targetTool: (p.targetTool as any) || 'Google Antigravity IDE',
        title: String(p.title || `Prompt ${idx + 1}`),
        contextSummary: String(p.contextSummary || 'Generated context from Mentor AI architect'),
        promptContent: String(p.promptContent || 'Build this feature cleanly using React and Firebase.'),
      }))
    : [];

  const roadmap = Array.isArray(gemini.roadmap)
    ? gemini.roadmap.filter((phase: any) => phase && typeof phase === 'object').map((phase: any, pIdx: number) => ({
        id: `phase_${pIdx + 1}`,
        phaseNumber: phase.phaseNumber || pIdx + 1,
        phaseName: String(phase.phaseName || `Phase ${pIdx + 1}`),
        summary: String(phase.summary || 'Milestone phase'),
        estimatedHoursTotal: 10,
        tasks: Array.isArray(phase.tasks)
          ? phase.tasks.filter((task: any) => task && typeof task === 'object').map((task: any, tIdx: number) => ({
              id: task.id || `task_${pIdx + 1}_${tIdx + 1}`,
              title: String(task.title || `Task ${tIdx + 1}`),
              description: String(task.description || 'Implementation step'),
              estimatedHours: 2,
              completed: Boolean(task.completed),
              criticalBeginnerPitfall: String(task.criticalBeginnerPitfall || 'Test in Chrome DevTools before committing.'),
              deliverable: String(task.deliverable || task.googleToolUsed || 'Working component'),
            }))
          : [],
      }))
    : [];

  const security = Array.isArray(gemini.security)
    ? gemini.security.filter((sec: any) => sec && typeof sec === 'object').map((sec: any, idx: number) => ({
        id: `sec_${idx + 1}`,
        category: normalizeSecurityCategory(sec.category),
        title: String(sec.title || 'Security Directive'),
        doThis: String(sec.doThis || 'Enforce permissions on server-side rules'),
        neverDoThis: String(sec.neverDoThis || 'Never use allow read, write: if true'),
        codeGood: String(sec.codeGood || 'allow write: if request.auth.uid == resource.data.ownerId;'),
        codeBad: String(sec.codeBad || 'allow write: if true;'),
        explanation: String(sec.explanation || 'Server authorization prevents unauthorized access.'),
      }))
    : [];

  const testing = Array.isArray(gemini.testing)
    ? gemini.testing.filter((test: any) => test && typeof test === 'object').map((test: any, idx: number) => ({
        id: `test_${idx + 1}`,
        title: String(test.title || `Smoke Test ${idx + 1}`),
        type: normalizeTestType(test.type),
        steps: safeStringList(test.steps, ['Open browser', 'Perform user action', 'Check result']),
        expectedResult: String(test.expectedResult || 'Expected behavior verified without console errors'),
        codeSample: `// Verified with ${test.googleTool || 'Chrome DevTools'}\nconsole.assert(response.ok === true);`,
      }))
    : [];

  const primaryDeploy = Array.isArray(gemini.deployment) ? gemini.deployment.find((item: any) => item && typeof item === 'object') || null : null;

  return {
    overview: {
      tagline: gemini.projectName || meta.title,
      summary: gemini.summary || meta.idea,
      targetUser: safeStringList(gemini.targetUsers, ['End Users']).join(', '),
      complexityScore: meta.experienceLevel === 'absolute_beginner' ? 'Beginner-Friendly' : 'Moderate',
      estimatedDevDays: meta.experienceLevel === 'absolute_beginner' ? 21 : 14,
      recommendedStack: {
        frontend: gemini.frontend?.framework || 'React 19 + Vite + Tailwind CSS v4',
        backend: gemini.backend?.serverFunctions?.[0] || 'Cloud Functions & Cloud Run',
        database: 'Cloud Firestore (Serverless)',
        styling: 'Tailwind CSS v4',
        auth: gemini.authentication?.methods?.[0] || 'Firebase Authentication (Google)',
      },
      keyArchitectureHighlights: safeStringList(gemini.coreFeatures, ['Smallest practical architecture', 'Firebase Security Rules authorization', 'Cloud Firestore persistence']),
      mentorNoteForBeginner: `Architect note: Build the thinnest vertical slice first! Deploy the landing page, verify Google Sign-In with Firebase, and save one record to Firestore before expanding features.`,
    },
    pages,
    frontend: {
      recommendedFramework: gemini.frontend?.framework || 'React 19 + Vite + Tailwind CSS v4',
      rationale: 'Smallest practical architecture recommended by Mentor AI architect for maximum speed and simplicity.',
      stateManagementTool: gemini.frontend?.stateManagement?.[0] || 'React Context API',
      stateRationale: 'Built directly into React with zero bundle overhead for beginner builders.',
      folderStructure: ['src/components', 'src/firebase', 'src/types', 'src/utils', 'server'],
      componentTree: Array.isArray(gemini.frontend?.components)
        ? gemini.frontend.components.filter((c: any) => c !== null && c !== undefined).map((c: any, idx: number) => ({
            id: `comp_${idx + 1}`,
            name: String(c),
            type: idx === 0 ? 'layout' : 'widget',
            description: `Core component recommended for ${gemini.projectName || meta.title}`,
          }))
        : [],
      starterHooks: safeStarterHooks(gemini.frontend?.starterHooks).length ? safeStarterHooks(gemini.frontend?.starterHooks) : [
        { name: 'useAuth', purpose: 'Listen to Firebase user session state' },
        { name: 'useFirestoreSync', purpose: 'Subscribe to real-time collections' },
      ],
    },
    backend: {
      architectureType: 'Serverless Route Handlers',
      backendFramework: 'Cloud Functions / Cloud Run',
      authStrategy: gemini.authentication?.methods?.[0] || 'Firebase Auth ID Token',
      corsPolicy: 'Same-Origin / Authorized Domains',
      endpoints,
      businessLogicServices: Array.isArray(gemini.backend?.responsibilities)
        ? safeStringList(gemini.backend.responsibilities).map((r: string, idx: number) => ({
            name: `Service ${idx + 1}`,
            responsibility: r,
          }))
        : [],
    },
    database: {
      databaseEngine: 'Firebase Firestore',
      databaseRationale: 'Cloud Firestore provides document isolation and real-time synchronization with server-enforced security rules.',
      tables,
      relationships,
      sqlSchemaPreview: `// Cloud Firestore Collections for ${gemini.projectName || meta.title}\n` +
        JSON.stringify(gemini.database?.collections || tables, null, 2),
    },
    authentication: {
      strategy: safeStringList(gemini.authentication?.methods, ['Firebase Authentication (Google)']).join(', '),
      roles: ['user', 'admin'],
      sessionStorage: 'HTTP-only Secure Cookie / Local SDK State',
      securityChecklist: [
        'Enforce Firestore Security Rules on server',
        'Verify request.auth.uid for all writes',
        'Never store auth tokens in unencrypted local variables',
      ],
    },
    uiux: {
      colorPalette: safeColorPalette(gemini.uiux?.colorPalette).length ? safeColorPalette(gemini.uiux?.colorPalette) : [
        { role: 'Primary Brand', hex: '#6366f1', label: 'Indigo 500', tailwindClass: 'bg-indigo-500', usage: 'Primary action buttons and active indicators' },
        { role: 'Dark Background', hex: '#020617', label: 'Slate 950', tailwindClass: 'bg-slate-950', usage: 'Main app dark surface' },
        { role: 'Surface Card', hex: '#0f172a', label: 'Slate 900', tailwindClass: 'bg-slate-900', usage: 'Elevated container panels' },
      ],
      typography: {
        headingFont: 'Plus Jakarta Sans',
        bodyFont: 'Plus Jakarta Sans',
        codeFont: 'JetBrains Mono',
        scaleNotes: '16px base font with 1.25 scale',
      },
      designRulesForBeginners: safeStringList(gemini.uiux?.layout, ['Use 8px spacing increments', 'Keep contrast high']),
      accessibilityChecklist: safeStringList(gemini.uiux?.accessibility, ['Support keyboard navigation', 'Provide contrast ratios >= 4.5:1']),
    },
    aiTools,
    promptGenerator,
    roadmap,
    security,
    testing,
    deployment: {
      primaryPlatform: {
        id: 'firebase_hosting',
        name: primaryDeploy?.name || 'Firebase Hosting / Cloud Run',
        category: 'Frontend',
        recommendedTier: 'Free Tier / Spark Plan',
        cost: '$0/month',
        setupSteps: safeStringList(primaryDeploy?.setupSteps, ['Run npm run build', 'Deploy dist directory via Firebase CLI']),
        envVarsRequired: ['VITE_FIREBASE_API_KEY'],
        bestPractices: safeStringList(primaryDeploy?.bestPractices, ['Use Firebase Security Rules in production']),
      },
      databasePlatform: {
        id: 'cloud_firestore',
        name: 'Cloud Firestore',
        category: 'Database',
        recommendedTier: 'Spark Plan (Free Tier)',
        cost: '$0/month',
        setupSteps: ['Enable Cloud Firestore in Firebase Console', 'Deploy firestore.rules'],
        envVarsRequired: [],
        bestPractices: ['Never leave rules in test mode in production'],
      },
      domainAndDnsGuide: [
        'Add custom domain in Firebase Hosting or Cloud Run Console',
        'Add DNS A and CNAME records with your domain registrar',
        'SSL certificate generates automatically in 15 minutes',
      ],
      preLaunchChecklist: [
        'Run Lighthouse audit in Chrome DevTools (target > 90 score)',
        'Verify Firebase Security Rules block unauthenticated writes',
        'Verify error boundaries catch client-side exceptions',
      ],
    },
    geminiData: buildCompactGeminiContext(gemini),
  };
}

