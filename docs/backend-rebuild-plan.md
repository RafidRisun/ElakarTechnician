# Backend rebuild plan

Implemented on 2026-11-27. The owner chose Clean Architecture, SOLID principles, EF Core, and code-first migrations and removed the repository pattern from scope. The API uses controllers and the four-project layout described below.

## Outcome and scope

Keep one deployable .NET 10 backend. Group code by feature within the four projects so a developer can trace a request through its controller, use case, domain rules, and data access. PostgreSQL and PostGIS stay in place. EF Core owns the persistence model and new schema migrations.

The rebuild preserves the Expo app's existing API. Keep URLs, request and response shapes, status and error codes, public and private fields, cookie and bearer behavior, rate limits, and asset URLs compatible. Preserve provider and admin accounts, active sessions, verification records, photos, published course revisions, progress, attempts, invoices, badges, and review history. Hosting changes and new product features are outside this plan.

## Approach

- **Recommended.** Replace one feature at a time in the current API. Move each feature's routes, use cases, rules, and data access together. The current PostgreSQL schema is the common contract during the transition, and each route has one active handler.
- **Alternative.** Build a parallel API and switch traffic when the full surface passes parity. That gives a clean implementation boundary, with more work to align session cookies, course state, background SMS dispatch, and deployment at cutover. Both approaches can use the same database baseline and project boundaries.

## Proposed project structure

| Project | Owns | Depends on |
| --- | --- | --- |
| `ElakarTechnician.Domain` | Business rules and values that can run in memory, such as validating Profile details and calculating whether a quiz score passes. | .NET base libraries. |
| `ElakarTechnician.Application` | Feature use cases, inputs and results, and interfaces for the data and external operations those use cases require. | Domain. |
| `ElakarTechnician.Infrastructure` | The data access layer. `ElakarDbContext`, EF entity mappings, use-case-specific data access, migrations, and file, map, and SMS adapters. | Application contracts, Domain as needed, and technical dependencies such as EF Core and Npgsql. |
| `ElakarTechnician.Api` | `Program.cs`, controllers by feature, HTTP contracts, session middleware, rate limits, and HTTP error mapping. | Application for use cases. Infrastructure at the composition root for registration and startup. |

Source dependencies point inward. Application defines what it needs and Infrastructure implements it. Keep ASP.NET Core, EF Core, and PostgreSQL types in the outer projects. `Program.cs` and its startup registration code connect them through dependency injection. Share domain rules between features where the app already shares them, such as validating personal details during signup and Profile updates. [Clean Architecture in .NET](https://learn.microsoft.com/en-us/dotnet/architecture/modern-web-apps-azure/common-web-application-architectures#clean-architecture)

### How a request reaches EF Core

Infrastructure uses `ElakarDbContext` directly for queries, updates, and change tracking. Application asks for a named operation with an application input and result. For `PUT /api/me`, that operation is `IProfileUpdateWriter`, which accepts the authenticated provider ID and validated editable fields. It returns the saved profile view. Public discovery has its own search operation with a limited public projection.

1. `ProvidersController` gets the provider identity from the session and maps the HTTP request to an application input.
2. `UpdateProfile` applies the Domain rules and passes a validated update to `IProfileUpdateWriter`.
3. The Infrastructure implementation updates the permitted columns through `ElakarDbContext` and reads back the owner's profile.

Follow the existing request in [Program.cs](../backend/ElakarTechnician.Api/Program.cs), [ProviderEndpoints.cs](../backend/ElakarTechnician.Api/Features/Providers/ProviderEndpoints.cs), and [ProviderWorkflows.cs](../backend/ElakarTechnician.Api/Features/Providers/ProviderWorkflows.cs).

### How the design applies SOLID

| Principle | Implementation rule |
| --- | --- |
| Single responsibility | Controllers handle HTTP, use cases coordinate work, Domain owns rules, and Infrastructure handles storage and external services. |
| Open/closed | Add new use cases alongside existing ones. Use an existing extension point such as the SMS sender interface when integrating a new provider. |
| Liskov substitution | Define observable interface contracts such as ownership, missing-record outcomes, and atomicity. Verify these behaviors against the real PostgreSQL implementation and use simple test doubles for use-case tests. |
| Interface segregation | Give each caller the operations it needs. Nearby search receives a search interface and a public result rather than an interface for all provider data. |
| Dependency inversion | Application owns the interfaces and their input and result types. Infrastructure supplies the implementations. The API composition root is where both meet. |

Enforce dependency direction with project references and automated architecture checks. Check that Domain has no outward project dependencies, Application references only Domain among app projects, and controllers use Application types for business operations. Audit access to Infrastructure from API code so references are limited to composition and startup. Pair these checks with tests for business rules and integration tests for persistence behavior. SOLID also guides code review, especially decisions about how much a class or interface owns.

### Persistence and transaction rules

- Use EF Core 10, the compatible Npgsql EF Core provider, and its NetTopologySuite plugin. Pin compatible versions of the packages and local `dotnet-ef` tooling during implementation. Keep spatial filtering in PostgreSQL. Map `geography(Point,4326)` explicitly and verify longitude/latitude order, the 500 m boundary, badge and distance ordering, pagination, and index usage. [Npgsql EF Core 10](https://www.npgsql.org/efcore/release-notes/10.0.html) · [PostGIS mapping](https://www.npgsql.org/efcore/mapping/nts.html)
- Scope the EF context and data adapters to one request or background job. The hosted SMS worker creates a scope per dispatch operation. Resolve scoped dependencies through the per-request middleware invocation and explicit startup scopes.
- Make atomicity part of each write operation's contract. For simple writes the adapter uses EF Core's commit. For multi-step writes the adapter uses an explicit transaction around the related changes. For example, password recovery consumes the proof, replaces the password hash, and revokes sessions together. Application and Domain own the policy, and the adapter rechecks database-dependent preconditions under the transaction. Preserve isolation levels, lock ordering, and idempotency. Keep targeted parameterized SQL in Infrastructure where PostgreSQL locking or atomic upserts are needed. Execute it on the same connection and transaction as the related EF changes. Keep external sends outside database transaction retries. [EF Core transactions](https://learn.microsoft.com/en-us/ef/core/saving/transactions)
- Use no-tracking projections for reads. Keep HTTP DTOs independent from EF entities. Verify that controllers preserve the current error envelope for malformed input and validation failures, since MVC can generate its own response before a use case runs. Translate EF-wrapped PostgreSQL unique violations in Infrastructure so affected routes still return HTTP 409 with `already_exists`. Include concurrent duplicate writes in parity tests.

## Code-first migration plan

1. **Record the current schema.** Inventory the result of SQL migrations 001–010 and the schema on a sanitized database copy. Map table and column names, types, defaults, nullability, keys, delete behavior, identity columns, constraints, and indexes. Include PostGIS and its GiST indexes, the invoice reference identity sequence, the `quiz_pass_score` SQL function, and the permanent-phone trigger. Keep lesson blocks as `json` and serialized publications as `text`. Preserve publication strings and revision IDs because quiz and progress records depend on them. Keep the [legacy SQL history](../backend/ElakarTechnician.Api/Sql) available for the upgrade path.
2. **Generate the EF baseline.** Create `InitialCreate` plus the model snapshot from the entity configurations. Provide a design-time context factory so migration tooling can construct the model without starting the API or running the catalog importer. Add explicit migration operations for objects that require custom SQL. Create `quiz_pass_score` before its partial index and the phone trigger function before the trigger. Verify that a clean PostGIS database can be created from EF migrations and then initialized with the existing import-once catalog step. Preserve local commands for validating content and bootstrapping an admin.
3. **Adopt EF on existing databases.** Bring older databases to the final legacy migration level using the existing migrator. On a restored copy, compare the application schema against the EF-created database. Use a dedicated adoption command or reviewed script to check migration history and PostgreSQL catalog definitions, including objects outside EF's model. In one transaction under the legacy migration advisory lock, reject an unknown or mismatched schema or record the actual `InitialCreate` migration ID and product version in EF's history without replaying its DDL. Make a second adoption run a no-op. Retain existing sequence values and verify the next invoice reference cannot collide. [EF Core migration baselining](https://learn.microsoft.com/en-us/ef/core/managing-schemas/migrations/managing#resetting-all-migrations)
4. **Switch schema ownership.** The legacy runner remains the sole owner during the feature transition. Once the baseline and adoption pass on both database paths, update the local launcher and normal test setup to use EF migrations. Keep explicit fixtures that prepare partial legacy schemas and run upgrade and adoption before starting the API. Apply reviewed SQL through a separate, serialized deployment step with schema-change permissions. New schema changes are committed as EF migrations and reviewed with their SQL. Rehearse a test-only follow-up migration to prove both database paths can advance beyond the baseline. [Applying EF Core migrations](https://learn.microsoft.com/en-us/ef/core/managing-schemas/migrations/applying)

## Implementation sequence

| Phase | Work | Exit check |
| --- | --- | --- |
| **0. Establish parity tests** | Inventory routes and real client assumptions. Capture current behavior against a disposable PostgreSQL/PostGIS instance. Cover success and failure for cookies, native bearer tokens, and provider/admin permissions. Record known review findings separately from migration regressions. | Existing suites and any missing contract cases define the expected response shapes and side effects. |
| **1. Establish layers and migrate Profile** | Add the projects, EF model, DI, and dependency checks. Move `GET /api/me`, `PUT /api/me`, and `POST /api/me/photo` together. Remove their old registrations in the same change. Move public discovery after spatial parity is verified. Keep demo verification mapped to its current handler until the identity phase. Build the initial EF migration and rehearse adoption on copies. | Dependency checks pass. The current app can open, edit, and reload a profile. Photo failure and retry remain compatible. Public search only exposes permitted fields and keeps its current eligibility, distance, and ranking. |
| **2. Move identity and SMS** | Convert sign-in, signup, sign-out, demo/live verification, password recovery, provider/admin sessions, and the SMS worker. Keep authentication realms and token transports distinct. Preserve code reservation, consumption, session revocation, and worker dispatch behavior. | Existing sessions behave as expected, reset revokes sessions, and concurrent verification consumes a code once. Send caps and cooldowns still work across processes and restarts. Tests use a fake sender. |
| **3. Move learning, Course Studio, and awards** | Start with the published catalog and draft/publication stores. Move lesson progress, quiz draws and scoring, invoices, demo awards, and manual badge review. Preserve stable revision IDs, attempt ordering, repeatable reads, history, and ownership checks. | Old courses and attempts still load. Quiz draws survive reload, stale revisions behave as before, concurrent invoice requests reuse the existing invoice, and badge review records each actual transition once. |
| **4. Finish HTTP and operations migration** | Move health, config, and map routes to controllers and preserve middleware behavior and static file serving. Retire transitional registrations and data access paths after their replacements pass. Switch migration ownership, verify bootstrap and publish output, and update the README and architecture guide. | Both clean install and verified upgrade can boot, seed, restart, and apply a follow-up migration. A published build handles requests from the existing frontend and serves assets from the existing file store. |

## Verification and cutover

- Run `npm run backend:build`, `npm run test:api`, `npm run test:phone-verification`, `npm run test:sms`, `npm run test:admin`, and `npm run test:badges` by affected phase and again before switching schema ownership. Add focused tests for EF adoption, failed adoption on schema drift, concurrency, and any missing endpoint contract coverage. Use PostgreSQL/PostGIS for persistence and transaction tests.
- Run `npm run test:web` and the affected Bengali and English browser journeys against the rebuilt API. Check signed devices for native bearer sessions, photo handling, and live SMS before a release that depends on them.
- Rehearse on a disposable copy with representative data. Compare schema, key relationships, data totals and representative records, private-field exposure, active sessions, invoice references, course revisions, and uploaded file references. Back up PostgreSQL and the upload directories together and verify restore before a real cutover.
- For databases upgraded from legacy, rehearse rolling back to the previous API build with one active SMS worker and the original migration history preserved. For clean EF-created databases, use the previous EF-compatible API build as the rollback target when available. The legacy API expects its own migration history at startup. If a later migration breaks backward compatibility, coordinate database and file recovery and account for writes made after the backup before restoring.

The rollout steps apply when adopting a hosted database. Disposable database rehearsals exercised the full legacy and fresh-install paths and a generated additive migration from both baselines. See the [current plan](current-plan.md) for verification results.

## First implementation increment

- [x] Run the existing API suite against a disposable PostGIS database and pin Profile request and response semantics.
- [x] Extract reusable Profile validation into Domain and add the Application operations for reading, updating, and uploading a photo. Check inner assembly dependencies and controller injection with `npm run test:architecture`.
- [x] Add scoped EF Core access for Profile and discovery. Keep the location geography type, coordinate order, badge projections, and server-side distance and pagination.
- [x] Connect the current routes to `ProvidersController`. Preserve first startup on a fresh database by reloading Npgsql's type information after the legacy migration creates PostGIS.
- [x] Complete the EF model across all persisted features, generate the code-first baseline, and rehearse verified adoption on both database paths.
- [x] Move identity, learning, Course Studio, badge review, map, and operations endpoints to controllers and Application interfaces.
- [x] Update local startup, migration tooling, integration fixtures, and publish contents.
