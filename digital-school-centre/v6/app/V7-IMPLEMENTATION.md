# Digital School Centre V7 — CBC/CBE upgrade

This branch adds a CBC/CBE-only assessment engine foundation. It deliberately excludes 8-4-4/KCSE grading and must not be merged into production until the school runs the test checklist.

## What is included
- Pure CBC engine: score normalization, weighted multi-component aggregation, school-configurable achievement bands, learner-level aggregation, tie-aware ranking, cohort statistics, progress comparison and mark completeness.
- An engine test script runnable with Node.js.
- V7 entry point and a dedicated analytics workbench that reuses the existing Supabase authentication and V6 school-scoped tables.
- Existing V6 workflows remain available and unchanged on the main branch.

## Data and grading rules
- Raw marks are normalized to percentages using each component's recorded maximum.
- If explicit component weights exist, weighted percentage is used. Otherwise, available numeric components receive equal weight.
- A subject is final only when all configured numeric components have a score. Partial results are shown as provisional and are excluded from final ranking unless explicitly enabled.
- Overall learner mean is the equal-weight mean of completed learning areas, not the mean of individual papers. This avoids subjects with more papers receiving extra influence.
- Missing marks are never converted to zero.
- Ties share positions (competition ranking: 1, 1, 3).
- Achievement bands are loaded from the school's existing `school_assessment_bands` table. The bundled defaults mirror the current V6 seed values only; school leaders must verify the approved framework before official use.
- This is a school assessment support tool, not a replacement for KNEC/KICD policy or official KJSEA reporting.

## Files
- `v7.html`: V7 landing page.
- `cbc-analytics.html`: authenticated CBC analytics workbench.
- `cbc-engine.js`: pure calculation engine.
- `cbc-engine.test.cjs`: Node.js tests.

## Test
```bash
node digital-school-centre/v6/app/cbc-engine.test.cjs
```

## Safe rollout
1. Deploy this branch to a Netlify Deploy Preview, not production.
2. Configure the preview to use a separate Supabase development project.
3. Use fictional learners and marks.
4. Test multiple papers, partial submissions, ties, streams, missing marks, teacher restrictions, moderation, approval, locking and report snapshots.
5. Review RLS policies and server-side RPCs before allowing any real school data.
6. Merge only after successful end-to-end testing and an owner-approved production migration plan.

No production database migration is included in this first V7 foundation. The current V6 schema already contains schools, memberships, learners, learning areas, assessments, components, marks, achievement bands and report snapshots.
