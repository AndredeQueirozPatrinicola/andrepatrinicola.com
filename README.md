# andrepatrinicola.com

Personal site and portfolio of André de Queiroz Patrinicola: browser games
written from scratch on a small engine of my own, labs, an interactive résumé
and a blog, in Portuguese, English and Spanish. Articles are written in
**Portfolio Studio** (`/admin`), a private CMS backed by
[andrepatrinicola-api](https://github.com/AndredeQueirozPatrinicola/andrepatrinicola-api).

Every page is pre-rendered to static HTML (React Router in framework mode with
`ssr: false`) and served from S3 through CloudFront. There is no runtime server.

The [portfolio evolution diagnosis and roadmap](docs/PORTFOLIO_EVOLUTION.md)
covers the site and its API, including agentic publishing, the professional
profile and content distribution.

The [Portfolio Studio MCP](packages/portfolio-mcp/README.md) provides local
stdio tools for drafts, SEO, images, editorial review and LinkedIn distribution.

## Structure

```text
apps/site/          The site (React Router 8, React 19, TypeScript, Vite 8)
  src/content/      Typed content: games, projects, résumé, profile
  src/data/         Repository interfaces + local implementations
  src/routes/       One module per page: loader, meta and component (admin/ = Portfolio Studio)
  src/features/     Page-specific components (home playfield, games, résumé, blog, admin, assistant, queue lab…)
  src/auth/         Cognito sign-in for the admin (OIDC + PKCE)
  src/i18n/         Locales, typed dictionaries, URL helpers
  src/seo/          Metadata, structured data, site origin
  src/styles/       Design tokens, themes, base styles
  e2e/              Playwright end-to-end and accessibility tests
games/              Canvas games, each a standalone Vite + TypeScript app
infra/              CloudFront Function and distribution setup guide
scripts/            Deploy assembly, the local production preview server and
                    studio/ (fetch the published content, re-encode images, report the deploy)
docs/               Architecture notes
```

## Requirements

- Node.js 22.22 or later and npm
- For end-to-end tests: `npx playwright install chromium` once

## Commands

```bash
npm install
npm run dev        # builds the games, then starts the site at localhost:5173
npm run dev:studio # same, with /admin against the API's local server (see below)
npm run build      # site + games, assembled into .deploy/
npm run preview    # serves .deploy/ with the production URL rules (localhost:4173)
npm run lint       # TypeScript + ESLint
npm test           # unit tests (Vitest) and CloudFront Function tests
npm run test:e2e   # Playwright against the built site (run `npm run build` first)
```

Work on a single game with its own dev server, e.g. `npm run dev:pong`.

## Common changes

- **Add a game:** create it under `games/<name>` with
  `"andre": { "type": "game", "slug": "<slug>", "published": true }` in its
  `package.json` and a `build` script, add it to `build:games`, then describe it
  in `apps/site/src/content/games.ts` (cover in `public/images/games/`). Its
  page, sitemap entry and prerendering follow from the content file; for a
  custom link preview, add it to the share-image script and set `ogImage`.
- **Add a lab project:** an entry in `apps/site/src/content/projects.ts`.
- **Update the résumé:** `apps/site/src/content/resume.ts` and the PDFs in
  `apps/site/public/resume/`.
- **Add a language:** a dictionary in `src/i18n/messages/` (TypeScript lists
  the missing keys), an entry in `src/i18n/config.ts`, and the new locale in
  each `Localized` content value.
- **Add a theme:** a `:root[data-theme="<name>"]` block overriding the semantic
  tokens in `src/styles/tokens.css`, and the name in `src/theme/theme.ts`.
- **Regenerate share images and favicons:**
  `python3 apps/site/scripts/generate-share-images.py` (needs Pillow).

## Deployment

Pushing to `main` runs `.github/workflows/deploy.yml`: lint, tests, build, upload
to S3 with cache headers per file type, and a CloudFront invalidation. The
distribution needs a URL-rewrite function and custom error responses for clean
URLs and real 404s; see [infra/README.md](infra/README.md).

Set the repository variable `SITE_URL` when a custom domain is added.

**Portfolio Studio.** Variables for the deploy: `STUDIO_API_URL` (the API's
`studio_api_url` output) and, from its `studio_auth` output,
`COGNITO_AUTHORITY`, `COGNITO_CLIENT_ID` and `COGNITO_DOMAIN`. With
`STUDIO_API_URL` set, every deploy (a push or a publication from the admin)
first asks the API for the content to publish, using the job's GitHub OIDC
token, and reports the result at the end. The deploy job must keep
`environment: production`, which the API checks. Publishing from the admin
needs the GitHub App described in the API's README.

**Portfolio Studio locally, without AWS.** In the API repository run
`npm run dev` (a local server at `localhost:3001` with simulated AWS, GitHub
and LinkedIn; see its README), then here `npm run dev:studio`. The admin opens
already signed in (simulated login, dev server only: `--mode studio-local`
is ignored by every build, and a test checks that the bundle has none of it).
Publishing runs this repository's deploy scripts against the local API: the
snapshot goes to `apps/site/content/`, images to `apps/site/public/media/`
(both git-ignored) and the blog updates without restarting.
`VITE_STUDIO_API_URL` overrides the API address.

To run the admin locally against the real API, add `http://localhost:5173` to
the API's `studio_dev_origins` and `studio_callback_urls`/`studio_logout_urls`
(`/admin/callback`, `/admin/signed-out`) and start `npm run dev` with the four
`VITE_*` variables above.

The contact form on the About page posts to the
[andrepatrinicola-api](https://github.com/AndredeQueirozPatrinicola/andrepatrinicola-api)
backend and needs two repository variables at build time: `CONTACT_API_URL`
(its `contact_url` output) and `TURNSTILE_SITE_KEY` (public Cloudflare
Turnstile key). Without them the page shows only the contact links.

**Portfolio assistant.** A chat button on the public pages
(`apps/site/src/features/assistant/`), backed by the API's `POST /ai/chat`
(Amazon Bedrock over the site's public content; design, limits and costs in
the API's `docs/AI_ASSISTANT.md`). It needs the repository variable
`AI_CHAT_API_URL` (the API's `ai_chat_url` output) and `TURNSTILE_SITE_KEY`;
without them the button is not rendered. Nothing is downloaded or sent until
the visitor opens it (the panel is a lazy chunk). The build also renders the
site's content as documents for the assistant (`/ai-knowledge.json`, moved to
`.knowledge/` by `scripts/assemble-deploy.mjs`, never uploaded to the bucket);
the deploy sends them to the API with `scripts/ai/upload-knowledge.mjs`
before reporting the deployment, and the API indexes them only if it succeeded.

**Distributed Systems Playground.** `/{pt,en,es}/labs/distributed-systems`
(`apps/site/src/features/queue-lab/`): an SQS queue simulated in the browser
(`simulation/engine.ts`, a deterministic discrete-event model with no React or
network), drawn by `diagram/`. It needs no variable and makes no requests. Its
AWS Live Mode is admin-only (`/admin/labs`, `features/queue-lab/live/`), uses
the Studio API and login, and only works when the API's `queue_lab_enabled`
is on. The lesson behind both is the API's `docs/DISTRIBUTED_SYSTEMS_LAB.md`.

**Cloud Architecture Studio.** `/{pt,en,es}/labs/architecture-studio`
(`apps/site/src/features/architecture-studio/`): an AWS architecture diagram
editor built on React Flow, entirely in the browser. The start page is
pre-rendered; the editor is a lazy chunk loaded when a diagram opens.
Diagrams are saved in `localStorage` and exported as JSON or PNG; templates
include this portfolio's real architecture with guided flows. It needs no
variable and makes no requests. Details in
[docs/ARCHITECTURE_STUDIO.md](docs/ARCHITECTURE_STUDIO.md).

More on the design decisions in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).
