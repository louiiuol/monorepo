# Getting Started

## Prerequisites

- Node.js 20+
- pnpm 10+

## Install Dependencies

```bash
pnpm install
```

## Run in Development

Run both frontend and backend:

```bash
pnpm dev
```

Run each app independently:

```bash
pnpm dev:ui
pnpm dev:api
```

## Build

```bash
pnpm build:ui:dev
pnpm build:api:dev
pnpm build:ui:prod
pnpm build:api:prod
```

## Discover Workspace Projects

```bash
npx nx show projects
npx nx graph
```
