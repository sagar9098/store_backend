# Database migrations

Run commands from `backend/`:

```powershell
npm run migrate:plan
npm run migrate
npm run migrate:status
npm run migrate:verify
```

The active baseline is:

| Version | Purpose |
|---|---|
| `001-treandythread` | Create missing Figma catalog products, store settings, category metadata and schema indexes. Preserve existing prices, stock, settings and indexes. |
| `002-home-content` | Fill missing managed Home style and occasion sections. Preserve edited and intentionally empty arrays. |
| `003-trendythread-brand` | Replace former store names in display settings, products, admin names and seller branding with `trendythread`. Preserve authentication credentials and historical order identifiers. Later Admin branding edits remain editable. |

Development startup creates missing accounts and current catalog data, then applies pending migrations. It preserves existing admin passwords. Production migrations run explicitly; provisioning an administrator uses `npm run seed` with the configured credentials. Cloudinary configuration is required for production media seeding. Migration commands themselves do not contact providers.

Planning and status are read-only. Application requires a MongoDB replica set or sharded cluster. The runner records checksums, results and attempts in `_migration_history` and uses a renewable owner-scoped database lease in `_migration_locks`. Failed additive steps can resume; completed steps are skipped. Duplicate SKUs, incompatible indexes, malformed managed Home sections, invalid prices/stock, changed checksums and unknown migration histories stop application. The runner does not drop indexes.

Applied migration files and their dependencies must remain immutable. Future changes require another numbered migration. Back up the target database and review `migrate:plan` before applying changes. Verify afterward. The lease excludes other migration runners, not application traffic.

## Local legacy cleanup

At the user's request, the former six migration steps were replaced by this current baseline. Old local lehenga products, their seeded orders and unused metadata were removed. Current TreandyThread products, orders, users and admin access were retained. The cleanup report is `docs/LEGACY-CLEANUP.json`; the full BSON Extended JSON backup is in the ignored `.local/` directory at the path recorded there.

This was a local development rebase, not a production upgrade. Existing remote databases with the former history must not use this baseline without a separately reviewed data transition and backup. Unknown history is intentionally rejected. `scripts/remove-legacy-local.js` is a one-time guarded maintenance script; stop the local API before running it. It refuses a remote URI, unexpected database, mixed/merchant orders and an already rebased history.

Historical commerce fixtures exist only under `tests/fixtures/` and run against disposable test databases. Application startup never imports them. Integration tests cover fresh installation, data preservation, idempotence, preflight validation, process lock recovery, failed-step resumption, history integrity, ordering and topology checks.

When the API already owns the embedded database, use `npm run verify:local` to check the existing local connection. Do not launch a second embedded database instance over the same data directory. CLI migration commands can use an explicit `MONGODB_URI` to connect to the running instance.
