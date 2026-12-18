# JSLH / SOMA CBE Learning Hub — Improvement Roadmap

**Status:** Development branch only. No production deployment, database migration, payment change, or publication is authorised by this document.

## Non-negotiable safeguards
- Preserve existing learner accounts, passwords, progress, purchases, M-Pesa records, PDFs, email flows, Supabase data and current production routes.
- Keep all changes on a separate branch until reviewed and explicitly approved.
- No paid services, subscriptions, paid APIs, or paid content generation.
- Never place service-role keys, Daraja secrets, Resend keys, access tokens, or private learner data in frontend code or Git.
- Use fictional/sample data for demonstrations and screenshots.

## Workstreams

### 1. Security and reliability
- Review every SECURITY DEFINER function for caller identity, ownership checks, input validation, fixed search_path, and minimum EXECUTE grants.
- Confirm RLS policies for every table and verify server-only tables remain inaccessible to browser roles.
- Review leaderboard and public profile output for child privacy and data minimisation.
- Test login, registration, password recovery, payment initiation, callback validation, entitlement creation, repeat access and refunds/support paths.
- Add .env and .env.* exclusions to .gitignore; retain only a placeholder .env.example.
- Verify GitHub branch protection and MFA settings manually where connector access is insufficient.

### 2. Learner content completeness
Build a content inventory by grade, learning area, term and topic. Each topic should have:
- Curriculum outcome / specific learning outcome reference, verified against the current approved curriculum.
- Learner-friendly explanation and key vocabulary.
- Worked examples or practical activity.
- Diagram / table / visual where useful.
- Formative questions with answers and explanations.
- Structured task with a marking guide.
- Source, reviewer, version and last-reviewed date.

Prioritise the nine junior-school learning areas across Grades 7–9. Expand other grades only against verified curriculum requirements; do not imply complete coverage where it is not available.

### 3. Teacher resources
- Inventory schemes, lesson plans, learner notes, CATs, end-term examinations, marking schemes and records of work by grade / learning area / term.
- Label each file with grade, learning area, term, year, version and resource type.
- Check each advertised download exists and that the payment / access duration matches the displayed price.
- Provide a free sample and clear preview before purchase.

### 4. School platform
- Provide a sample school using fictional data.
- Publish clear onboarding and role guides for school owner, administrator, teacher and parent.
- Verify tenant isolation, permissions, report-card calculations, missing-mark handling, imports and exports before promoting features.
- Explain which features are live, in pilot, or planned.

### 5. Parent and learner experience
- Improve mobile navigation, search, filters and clear resource labels.
- Add parent guidance for study routines, assessment interpretation and transition planning.
- Provide topic mastery, revision recommendations and progress summaries without exposing children's personal information publicly.
- Make accessibility, low-bandwidth use and printable resources first-class requirements.

### 6. Search and growth
- Maintain a sitemap containing only real, public, canonical pages.
- Exclude login, account, admin, payment, private learner and internal test routes from indexing.
- Give public learning pages unique titles, descriptions, headings and useful original content.
- Configure Search Console and analytics only after the owner supplies and approves the required identifiers.
- Publish original, reviewed educational articles; do not copy copyrighted textbooks or examination papers.

## Release gates
A change can be proposed for production only after:
1. Static checks and relevant automated tests pass.
2. Manual mobile and desktop review is complete.
3. Login, learner data, payment and download regression tests pass.
4. Security review finds no new exposure.
5. Owner reviews the preview and explicitly approves production deployment.

## Budget
KSh 0. Prefer existing connected tools, free tiers and local development. If a task requires a paid feature, stop and present a free alternative rather than incur a charge.
