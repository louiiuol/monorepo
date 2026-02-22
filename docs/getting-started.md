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
pnpm grm:serve
```

Run each app independently:

```bash
pnpm grm-ui:serve
pnpm grm-api:serve
pnpm wui-docs:serve
```

## Build

```bash
pnpm grm-ui:build
pnpm grm-api:build
pnpm wui-docs:build
pnpm grm-ui:build:prod
pnpm grm-api:build:prod
pnpm wui-docs:build:prod
```

## Discover Workspace Projects

```bash
npx nx show projects
npx nx graph
```
