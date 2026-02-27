# Business Rules - <entity-name>

## Purpose

Define what this entity models inside the library.

## Invariants

- <rule that must always hold>
- <rule that must always hold>

## Accepted Inputs

| Input | Format | Constraints |
| --- | --- | --- |
| <input> | <format> | <constraints> |

## Produced Outputs

| Output | Format | Guarantees |
| --- | --- | --- |
| <output> | <format + TS type/interface name> | <guarantees> |

### Output Schema (TypeScript)

```ts
export type <EntityNameOutput> = {
  // Define output payload fields actually produced by the implementation.
};
```

## Failure Cases

| Case | Error | Expected Behavior |
| --- | --- | --- |
| <case> | <error> | <behavior> |

## Source Mapping

- Implementation: `<path/to/code>`
- Validation/tests: `<path/to/test>`
