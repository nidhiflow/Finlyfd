# Finly frontend

React, TypeScript and Vite web application and PWA for personal income and expense tracking. [Live application](https://nidhiflow.in).

- [Backend](https://github.com/nidhiflow/Finlyfe-Backend)
- [Database](https://github.com/nidhiflow/finly-db)
- [Architecture and frontend/backend/database dependency map](https://github.com/nidhiflow/Finlyfe-Backend/blob/main/docs/ARCHITECTURE.md)
- [OpenAPI route inventory](https://github.com/nidhiflow/Finlyfe-Backend/blob/main/docs/openapi.json)

```bash
npm ci
npm run typecheck
npm test
npm run build
```

The central HTTP API client is src/app/services/api.ts. Cross-repository CI verifies every statically resolvable call against the mounted Express routes. When changing an API contract, coordinate the backend and DB changes; run the backend contract checks and integration tests before deployment. Use fresh worktrees for releases rather than overwriting local edits.
