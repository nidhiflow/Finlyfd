# Finly 1.1.0 (release candidate 2)
 
- Dev: 1.1.0-rc.2. Production: 1.1.0 only after acceptance.
- Payment types: EMI, prepayment, interest-only, fees, settlement; confirmed amounts are authoritative.
- Loan schedules, floating rates, statement reconciliation and prepayment estimates.
- Reconciliation: category cash flow, calendar, actual bank balance vs period balance.
- Editable saved repayment groups and normal account details; avoid duplicate loan receipts.
- Extended bank list, personalised local dashboard insight, footer and environment/version badge.
 
## Release process
Push paired frontend/backend/database changes to dev; CI and isolated Dev deployment must pass.
Test with synthetic data only; verify core flows and rollback plan. After approval, merge paired
dev-to-main PRs (backend compatible first), run production smoke checks, and tag all repositories
with the same version. Do not copy production secrets or user records to Dev. Increase PATCH for
fixes, MINOR for compatible features, MAJOR for breaking changes. Record deployment and SHA in release notes.
