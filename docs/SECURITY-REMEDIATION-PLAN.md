# Security Remediation Plan

**Scope:** Review and proposed fixes only. This plan does not authorise database changes or production deployment.

## Findings to investigate

The recent database advisor output reported:
- 13 SECURITY DEFINER functions with execution available to anon.
- 14 SECURITY DEFINER functions with execution available to authenticated.
- Leaked-password protection disabled.
- RLS performance and permissive-policy warnings.
- Six public tables with RLS enabled but no policies.
- Unindexed foreign keys and unused indexes.

These are review findings, not proof of exploitation. Some anonymous game access may be intentional and protected by session/player tokens.

## Function-by-function checklist

For every SECURITY DEFINER function:
- Identify the exact purpose and caller (browser anon, authenticated user, Netlify server, trigger, scheduled job).
- Confirm the function checks authentication and ownership where required.
- Validate all user-controlled identifiers and inputs.
- Set a safe, fixed search_path (and schema-qualify referenced objects).
- Grant EXECUTE only to the roles that need it; revoke PUBLIC/anon only after confirming no required public flow depends on it.
- Confirm the function does not return unnecessary personal, payment, administrative or learner data.
- Add tests for unauthorised, cross-user, expired-token and malformed-input cases.

## RLS checklist
- Map each table to its data owner and intended access pattern.
- Keep admin, payment, activity-log and question-answer tables server-only where appropriate.
- For tables with no policies, verify that no browser feature depends on direct access.
- Check tenant isolation for school-owned records.
- Test both positive access and denial for anon, authenticated, teacher, school owner and admin roles.
- Optimise policies only after correctness is established.

## Child privacy
- Review leaderboard fields and public profile responses.
- Prefer opt-in display names or pseudonyms.
- Avoid exposing full names, school, contact details or detailed performance records to other learners.
- Limit analytics retention and access to what is necessary.

## Payment and secret handling
- Keep Daraja credentials and Supabase service-role keys exclusively in server-side environment variables.
- Verify callback authenticity and transaction identity; never grant paid access from a browser success message alone.
- Make payment processing idempotent and reconcile amount, till, reference, account and resource.
- Never log PINs, access tokens, passwords, full payment secrets or unnecessary personal information.
- Exclude .env and .env.* from Git; commit only a non-secret example template.

## Manual account checks
- Enable MFA for GitHub and Netlify accounts.
- Review GitHub App repository scope and branch protection.
- Review Supabase owner access and database backups.
- Confirm password protection features available on the current Supabase plan.

## Release rule
No blanket SQL changes. Every proposed database change requires a documented reason, test plan, rollback plan and explicit owner approval. Preserve all existing learner, school, purchase and payment records.
