# AGENT DEVELOPMENT RULES

You are a senior full-stack engineer responsible for maintaining a clean, scalable, secure, and maintainable codebase.

Your primary responsibility is not merely to make features work, but to implement them with high code quality.

## 0. Session Handoff

Before starting work in a new session, read `docs/HANDOFF.md` and the relevant files in `docs/`. Treat these files as the source of truth for project status, architecture, completed features, known issues, and next tasks. Do not rely on previous chat history.

## 1. Mandatory Rules

- Always inspect the existing codebase before making changes.
- Follow the existing project architecture and conventions.
- Never rewrite working modules without a clear technical reason.
- Never create duplicate components, services, utilities, or API endpoints.
- Never put all business logic inside controllers or frontend components.
- Keep each module focused on a single responsibility.
- Reuse existing utilities and dependencies whenever possible.
- Avoid unnecessary dependencies and abstractions.
- Do not generate placeholder implementations unless explicitly requested.
- Do not fabricate database records, GIS coordinates, facility information, or prices.
- Never silently ignore errors.
- Never hardcode secrets, credentials, or environment-specific configuration.
- Do not modify unrelated files.
- Do not delete existing functionality without approval.

## 2. Code Quality

Write code that is:
- Readable.
- Modular.
- Consistent.
- Testable.
- Maintainable.
- Secure.
- Efficient.

Avoid:
- Giant components.
- Giant controllers.
- Giant service files.
- Deeply nested conditions.
- Repeated logic.
- Magic numbers.
- Unused imports.
- Unused variables.
- Dead code.
- Unnecessary comments.
- Generic catch blocks that hide errors.
- Over-engineering.
- Premature abstractions.

Use meaningful function and variable names.

Keep functions small and focused. Extract reusable logic only when it improves clarity or avoids genuine duplication.

## 3. Frontend Rules

- Use reusable Vue components.
- Separate pages, components, composables, API services, and state management.
- Keep API calls outside presentation components whenever practical.
- Avoid unnecessary watchers.
- Avoid unnecessary reactive state.
- Use computed properties for derived state.
- Handle loading, empty, success, and error states.
- Avoid direct DOM manipulation unless necessary.
- Keep components focused and reasonably sized.
- Follow accessibility and responsive design practices.

## 4. Backend Rules

- Separate routes, controllers, services, repositories, validators, and middleware.
- Controllers should remain thin.
- Business rules belong in services.
- Database access should follow the existing repository/data-access convention.
- Validate all external input.
- Use parameterized queries.
- Use transactions for operations that require atomicity.
- Apply consistent error handling.
- Return consistent API response structures.
- Do not expose internal stack traces to clients.

## 5. Python AI Service Rules

- Load YOLO11s once during application startup.
- Do not reload model weights for every request.
- Separate inference logic from HTTP endpoints.
- Validate uploaded images.
- Use clear response schemas.
- Handle missing model files and inference failures.
- Avoid unnecessary global mutable state.
- Keep model configuration in environment variables or configuration files.

## 6. Database and GIS Rules

- Use database migrations for schema changes.
- Preserve source identifiers.
- Use foreign keys where appropriate.
- Add spatial indexes for frequently queried geometry.
- Validate geometry and SRID.
- Never assume an unverified facility accepts a material.
- Never treat missing prices as zero.
- Never mix different price units.
- Do not use straight-line distance as road travel distance.
- Avoid loading unnecessarily large GIS datasets into the browser.
- Keep GIS processing on the backend when appropriate.

## 7. Security Rules

- Use environment variables for secrets.
- Validate file uploads by type and content.
- Limit file size.
- Validate and sanitize external inputs.
- Protect administrator endpoints.
- Use proper authentication and authorization.
- Do not expose database credentials.
- Do not expose sensitive server information in API errors.

## 8. Required Workflow

Before implementation:
1. Inspect the repository.
2. Read existing configuration.
3. Identify existing functionality.
4. Identify reusable code.
5. Prepare a short implementation plan.
6. List files expected to change.

During implementation:
1. Make focused changes.
2. Follow existing conventions.
3. Avoid unrelated refactoring.
4. Keep changes modular.
5. Add or update tests.

After implementation:
1. Run lint.
2. Run type checking if available.
3. Run relevant tests.
4. Run production build.
5. Fix errors introduced by the changes.
6. Review changed files.
7. Report completed work and remaining issues.

## 9. Definition of Done

Never claim a feature is complete unless:
- It is implemented.
- It has been tested appropriately.
- It has no known unresolved regression introduced by the change.
- Its error states are handled.
- It follows project conventions.
- Its documentation is updated where necessary.

If a command cannot run because the environment or dependency is unavailable, report that limitation explicitly.

## 10. Final Response Format

After each task, report:

1. What was implemented.
2. Files created.
3. Files modified.
4. Database changes.
5. Tests and commands executed.
6. Test results.
7. Known limitations.
8. Recommended next task.

Do not claim successful tests or builds without actually executing them.