# V6 CBC Academic Management Upgrade

This feature branch adds the CBC achievement and teacher assignment workflow for Digital School Centre V6.

## Database rollout

Apply the SQL migrations in order after the existing V6 foundation and assessment migrations:

1. `021_cbc_eight_level_achievement_bands.sql`
2. `022_teacher_class_scoped_permissions.sql`
3. `023_close_legacy_teacher_read_policies.sql`
4. `024_fix_teacher_scoped_read_policies.sql`
5. `025_secure_membership_helper_functions.sql`
6. `026_revoke_trigger_rpc_execution.sql`

The migrations have been applied to the separate `digital-school-centre-v6` development Supabase project. Do not apply them to the Junior School Learning Hub production database.

## School leadership: set up a teacher

1. Create the staff member in **Live Workspace → Teachers & Staff**.
2. Ask the teacher to create a V6 account using their school email.
3. Return to the Staff tab and select the staff profile.
4. Link the teacher's registered email.
5. Assign the grade and, if needed, a specific stream.
6. Assign each learning area the teacher is responsible for.
7. The teacher signs in again and opens the learner and assessment modules.

An assignment to a whole grade (no stream selected) covers every stream in that grade. A stream-specific assignment is limited to that stream.

## Teacher access rules

- Learner lists are limited to assigned classes/streams.
- Learner registration is performed through the `teacher_register_learner` RPC and is limited to assigned classes/streams.
- Marks are limited to both the assigned learner cohort and assigned learning areas.
- Teachers cannot manage school-wide setup, approve/lock assessments, or view report snapshots for other classes.
- Database policies remain the enforcement layer; hiding a button in the browser is not treated as security.

## Academic analysis

- The eight school-configurable CBC codes are EE1, EE2, ME1, ME2, AE1, AE2, BE1 and BE2.
- The seeded ranges follow the V6 platform reference already stored in the foundation schema. School leadership must verify the current applicable KNEC/CBC reference and confirm the school's ranges before official use.
- Learning-area and stream rankings use learner means to avoid overweighting learners with multiple components.
- Improvement compares a learner's mean numeric percentage across two selected assessments. It is a percentage-point comparison and does not adjust for assessment difficulty or different subject coverage.
- Equal learner/stream and improvement means share positions; missing marks are not treated as zero.
- Calculated CBC achievement codes are included in report previews and saved report snapshots.

## Required acceptance tests before production

- Test at least two separate schools and verify no cross-school data access.
- Test teachers assigned to one stream, an entire grade, and multiple learning areas.
- Confirm a teacher cannot list, register, or mark a learner outside the assigned class/stream.
- Confirm a teacher cannot enter marks for an unassigned learning area.
- Test no marks, partial marks, descriptor-only results, ties, and different component maximum scores.
- Confirm approved/locked results and report snapshots remain immutable.
- Verify the configured achievement ranges with the school's current official assessment guidance.
