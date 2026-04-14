#!/usr/bin/env node

import {
  existsSync,
  mkdirSync,
  readdirSync,
  rmdirSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import { dirname, resolve } from "node:path";
import * as ts from "typescript";

const workspaceRoot = process.cwd();
const appRouterPath = resolve(
  workspaceRoot,
  "libs/shared/trpc/src/lib/app-router.ts",
);
const appSourcePath = resolve(
  workspaceRoot,
  "apps/gourmy-api/src/app.ts",
);
const trpcIndexOutputPath = resolve(
  workspaceRoot,
  "libs/shared/trpc/docs/api-reference.md",
);
const trpcRouterOutputDirectoryPath = resolve(
  workspaceRoot,
  "libs/shared/trpc/docs/api-reference",
);
const apiHttpOutputPath = resolve(
  workspaceRoot,
  "apps/gourmy-api/docs/http-api-reference.md",
);
const apiTrpcLinkOutputPath = resolve(
  workspaceRoot,
  "apps/gourmy-api/docs/api-reference.md",
);
const legacyApiRouterOutputDirectoryPath = resolve(
  workspaceRoot,
  "apps/gourmy-api/docs/api-reference",
);

main();

function main() {
  if (!existsSync(appRouterPath)) {
    fail(`Missing app router file: ${toWorkspacePath(appRouterPath)}`);
  }

  const tsFiles = collectTsFiles(resolve(workspaceRoot, "libs/shared/trpc/src"));
  if (existsSync(appSourcePath)) {
    tsFiles.push(appSourcePath);
  }
  const program = ts.createProgram(tsFiles, {
    allowJs: false,
    target: ts.ScriptTarget.ES2022,
    module: ts.ModuleKind.ESNext,
  });
  const checker = program.getTypeChecker();
  const sourceFile = program.getSourceFile(appRouterPath);

  if (!sourceFile) {
    fail(`Unable to load source file: ${toWorkspacePath(appRouterPath)}`);
  }

  const appRouterDeclaration = findVariableDeclaration(sourceFile, "appRouter");
  if (!appRouterDeclaration?.initializer) {
    fail("Unable to resolve `appRouter` initializer.");
  }

  const routeEntries = [];
  const visitedRouters = new Set();
  parseRouterExpression({
    expression: appRouterDeclaration.initializer,
    sourceFile,
    namespace: [],
    routeEntries,
    routeGroupDescription: getDeclarationDescription(appRouterDeclaration),
    checker,
    program,
    visitedRouters,
  });

  routeEntries.sort((left, right) => left.route.localeCompare(right.route));
  const httpRouteEntries = extractExpressRoutes({ program, checker });
  const routesByRouter = groupRoutesByRouter(routeEntries);
  const routerFileEntries = [];

  mkdirSync(dirname(trpcIndexOutputPath), { recursive: true });
  mkdirSync(trpcRouterOutputDirectoryPath, { recursive: true });
  clearGeneratedRouterFiles(trpcRouterOutputDirectoryPath);

  for (const [routerName, routerRoutes] of routesByRouter) {
    const fileName = `${toRouterFileName(routerName)}.md`;
    const filePath = resolve(trpcRouterOutputDirectoryPath, fileName);
    const markdown = renderRouterMarkdown(routerName, routerRoutes);

    writeFileSync(filePath, markdown);

    routerFileEntries.push({
      routerName,
      routeCount: routerRoutes.length,
      relativePathFromIndex: `./api-reference/${fileName}`,
    });
  }

  const trpcIndexMarkdown = renderTrpcIndexMarkdown({
    routerFileEntries,
    totalRouteCount: routeEntries.length,
  });
  writeFileSync(trpcIndexOutputPath, trpcIndexMarkdown);

  if (httpRouteEntries.length > 0) {
    const markdown = renderHttpMarkdown(httpRouteEntries);
    writeFileSync(apiHttpOutputPath, markdown);
  }

  const apiTrpcLinkMarkdown = renderApiTrpcLinkMarkdown({
    hasHttpRoutes: httpRouteEntries.length > 0,
  });
  writeFileSync(apiTrpcLinkOutputPath, apiTrpcLinkMarkdown);

  if (existsSync(legacyApiRouterOutputDirectoryPath)) {
    clearGeneratedRouterFiles(legacyApiRouterOutputDirectoryPath);
    removeDirectoryIfEmpty(legacyApiRouterOutputDirectoryPath);
  }

  console.log(
    `Generated API references: ${toWorkspacePath(trpcIndexOutputPath)} (tRPC ${routerFileEntries.length} router file(s), ${routeEntries.length} route(s)) + ${toWorkspacePath(apiHttpOutputPath)} (HTTP ${httpRouteEntries.length} route(s))`,
  );
}

function collectTsFiles(rootPath) {
  const files = [];
  const entries = ts.sys.readDirectory(rootPath, [".ts"], undefined, undefined);
  for (const entry of entries) {
    if (entry.endsWith(".spec.ts")) {
      continue;
    }
    files.push(entry);
  }

  return [...new Set(files)];
}

function findVariableDeclaration(sourceFile, variableName) {
  let found = null;

  traverse(sourceFile, (node) => {
    if (!ts.isVariableDeclaration(node)) {
      return;
    }

    if (!ts.isIdentifier(node.name)) {
      return;
    }

    if (node.name.text !== variableName) {
      return;
    }

    found = node;
  });

  return found;
}

function parseRouterExpression({
  expression,
  sourceFile,
  namespace,
  routeEntries,
  routeGroupDescription,
  checker,
  program,
  visitedRouters,
}) {
  const resolved = resolveExpression(expression, sourceFile, checker);
  if (!resolved) {
    return;
  }

  const routerCall = getRouterCallExpression(resolved.node);
  if (!routerCall) {
    return;
  }

  const routerDeclarationId = getNodeIdentity(resolved.node);
  if (routerDeclarationId && visitedRouters.has(routerDeclarationId)) {
    return;
  }

  if (routerDeclarationId) {
    visitedRouters.add(routerDeclarationId);
  }

  const routerObjectLiteral = routerCall.arguments[0];
  if (!routerObjectLiteral || !ts.isObjectLiteralExpression(routerObjectLiteral)) {
    return;
  }

  for (const property of routerObjectLiteral.properties) {
    const propertyName = getPropertyName(property.name);
    if (!propertyName) {
      continue;
    }

    const initializer = getPropertyInitializer(property);
    if (!initializer) {
      continue;
    }

    const nestedResolved = resolveExpression(initializer, resolved.sourceFile, checker);
    if (!nestedResolved) {
      continue;
    }

    const nestedRouterCall = getRouterCallExpression(nestedResolved.node);
    if (nestedRouterCall) {
      const nestedGroupDescription =
        getDeclarationDescription(nestedResolved.declaration) ?? routeGroupDescription;
      parseRouterExpression({
        expression: nestedResolved.node,
        sourceFile: nestedResolved.sourceFile,
        namespace: [...namespace, propertyName],
        routeEntries,
        routeGroupDescription: nestedGroupDescription,
        checker,
        program,
        visitedRouters,
      });
      continue;
    }

    const procedureData = parseProcedureExpression(
      nestedResolved.node,
      nestedResolved.sourceFile,
      checker,
      routeGroupDescription,
    );

    if (!procedureData) {
      continue;
    }

    routeEntries.push({
      route: [...namespace, propertyName].join("."),
      kind: procedureData.kind,
      description:
        procedureData.description ??
        "No explicit procedure description was found in router metadata.",
      flow: procedureData.flow,
      inputSchema: procedureData.inputSchema,
      inputSchemaSource: procedureData.inputSchemaSource,
      outputSchema: procedureData.outputSchema,
      outputSchemaSource: procedureData.outputSchemaSource,
    });
  }
}

function parseProcedureExpression(
  expression,
  sourceFile,
  checker,
  routeGroupDescription,
) {
  if (!ts.isCallExpression(expression)) {
    return null;
  }

  const chain = [];
  let cursor = expression;

  while (
    ts.isCallExpression(cursor) &&
    ts.isPropertyAccessExpression(cursor.expression)
  ) {
    chain.unshift({
      method: cursor.expression.name.text,
      args: [...cursor.arguments],
      call: cursor,
    });
    cursor = cursor.expression.expression;
  }

  const root = ts.isPropertyAccessExpression(cursor) ? cursor.name.text : null;
  if (root !== "procedure") {
    return null;
  }

  let kind = null;
  let inputArg = null;
  let outputArg = null;
  let metaArg = null;
  let resolverArg = null;

  for (const step of chain) {
    if (step.method === "input" && step.args[0]) {
      inputArg = step.args[0];
    }
    if (step.method === "output" && step.args[0]) {
      outputArg = step.args[0];
    }
    if (step.method === "meta" && step.args[0]) {
      metaArg = step.args[0];
    }
    if (
      (step.method === "query" ||
        step.method === "mutation" ||
        step.method === "subscription") &&
      step.args[0]
    ) {
      kind = step.method;
      resolverArg = step.args[0];
    }
  }

  if (!kind) {
    return null;
  }

  const metadataDescription =
    readDescriptionFromMeta(metaArg) ??
    readDescriptionFromMetaText(getNodeText(expression, sourceFile));
  const description = metadataDescription ?? routeGroupDescription ?? null;
  const flow = inferImplementedFlowFromResolver({
    kind,
    resolverExpression: resolverArg,
    sourceFile,
  });

  const inputSchema = inputArg
    ? {
        type: "validated",
        validator: getNodeText(inputArg, sourceFile),
      }
    : null;
  const inputSchemaSource = inputArg ? getNodeText(inputArg, sourceFile) : null;

  const outputSchema = outputArg
    ? {
        type: "validated",
        validator: getNodeText(outputArg, sourceFile),
      }
    : inferOutputSchemaFromResolver(resolverArg, sourceFile, checker);
  const outputSchemaSource = outputArg ? getNodeText(outputArg, sourceFile) : null;

  return {
    kind,
    description,
    flow,
    inputSchema,
    inputSchemaSource,
    outputSchema,
    outputSchemaSource,
  };
}

function extractExpressRoutes({ program, checker }) {
  const sourceFile = program.getSourceFile(appSourcePath);
  if (!sourceFile) {
    return [];
  }

  const routes = [];

  traverse(sourceFile, (node) => {
    const route = parseExpressRouteCall(node, sourceFile, checker);
    if (route) {
      routes.push(route);
    }
  });

  return routes.sort((left, right) => left.route.localeCompare(right.route));
}

function parseExpressRouteCall(node, sourceFile, checker) {
  if (!ts.isCallExpression(node) || !ts.isPropertyAccessExpression(node.expression)) {
    return null;
  }

  if (!ts.isIdentifier(node.expression.expression)) {
    return null;
  }

  if (node.expression.expression.text !== "app") {
    return null;
  }

  const methodName = node.expression.name.text.toLowerCase();
  if (!isHttpMethodName(methodName)) {
    return null;
  }

  const pathArgument = node.arguments[0];
  if (!pathArgument || !ts.isStringLiteral(pathArgument)) {
    return null;
  }

  const routePath = pathArgument.text;
  const httpMethod = methodName.toUpperCase();
  const routeSignature = `${httpMethod} ${routePath}`;
  const handler = findExpressRouteHandler(node);
  const inputData = inferExpressInputSchema(routePath, handler, sourceFile);
  const outputData = inferExpressOutputSchema(handler, sourceFile, checker);
  const description =
    getLeadingJsDocDescription(sourceFile, node.pos, [
      node.parent?.pos,
      node.parent?.parent?.pos,
    ]) ?? `Express route exposed at ${routeSignature}.`;
  const flow = inferImplementedFlowFromHttpHandler({
    httpMethod,
    routePath,
    handler,
    sourceFile,
  });

  return {
    route: routeSignature,
    kind: "http",
    description,
    flow,
    inputSchema: inputData.schema,
    inputSchemaSource: inputData.source,
    outputSchema: outputData.schema,
    outputSchemaSource: outputData.source,
  };
}

function inferImplementedFlowFromResolver({
  kind,
  resolverExpression,
  sourceFile,
}) {
  if (!resolverExpression) {
    return [`Unable to inspect ${kind} implementation: resolver handler is missing.`];
  }

  const steps = [];
  const topLevelStatements = getFunctionTopLevelStatements(resolverExpression);

  for (const statement of topLevelStatements) {
    if (ts.isVariableStatement(statement)) {
      for (const declaration of statement.declarationList.declarations) {
        const declarationStep = describeVariableDeclaration({
          declaration,
          sourceFile,
        });
        if (declarationStep) {
          steps.push(declarationStep);
        }
      }
      continue;
    }

    if (ts.isReturnStatement(statement) && statement.expression) {
      steps.push(...describeReturnedPayload({
        expression: statement.expression,
        sourceFile,
        prefix: "payload",
      }));
      continue;
    }
  }

  if (steps.length === 0) {
    const directReturnExpression = getResolverReturnExpression(resolverExpression);
    if (directReturnExpression) {
      steps.push(
        ...describeReturnedPayload({
          expression: directReturnExpression,
          sourceFile,
          prefix: "payload",
        }),
      );
    }
  }

  return steps.length > 0
    ? steps
    : ["Implementation details could not be inferred from the resolver body."];
}

function inferImplementedFlowFromHttpHandler({
  httpMethod,
  routePath,
  handler,
  sourceFile,
}) {
  if (!handler) {
    return [
      `No inline handler implementation was found for \`${httpMethod} ${routePath}\`.`,
    ];
  }

  const steps = [`Handles \`${httpMethod} ${routePath}\` in the Express app.`];

  const topLevelStatements = getFunctionTopLevelStatements(handler);
  for (const statement of topLevelStatements) {
    if (ts.isVariableStatement(statement)) {
      for (const declaration of statement.declarationList.declarations) {
        const declarationStep = describeVariableDeclaration({
          declaration,
          sourceFile,
        });
        if (declarationStep) {
          steps.push(declarationStep);
        }
      }
    }
  }

  const responseCall = findResponseCall(handler);
  if (responseCall?.payloadExpression) {
    steps.push(
      `Sends response via \`res.${responseCall.methodName}(...)\` using payload logic below.`,
    );
    steps.push(
      ...describeReturnedPayload({
        expression: responseCall.payloadExpression,
        sourceFile,
        prefix: "response payload",
      }),
    );
  } else {
    steps.push("No `res.send` or `res.json` payload expression was detected.");
  }

  return steps;
}

function getFunctionTopLevelStatements(functionExpression) {
  if (ts.isArrowFunction(functionExpression)) {
    if (ts.isBlock(functionExpression.body)) {
      return [...functionExpression.body.statements];
    }
    return [];
  }

  if (ts.isFunctionExpression(functionExpression)) {
    return [...(functionExpression.body?.statements ?? [])];
  }

  return [];
}

function describeVariableDeclaration({ declaration, sourceFile }) {
  if (!ts.isIdentifier(declaration.name) || !declaration.initializer) {
    return null;
  }

  const name = declaration.name.text;
  const initializerText = getNodeText(declaration.initializer, sourceFile);

  if (initializerText === "process.memoryUsage()") {
    return `Reads process memory snapshot into \`${name}\` with \`process.memoryUsage()\`.`;
  }

  if (initializerText === "process.uptime()") {
    return `Reads process uptime into \`${name}\` with \`process.uptime()\`.`;
  }

  if (initializerText === "new Date().toISOString()") {
    return `Generates current ISO timestamp into \`${name}\`.`;
  }

  return `Computes \`${name}\` from \`${initializerText}\`.`;
}

function describeReturnedPayload({ expression, sourceFile, prefix }) {
  const prefixLabel = capitalizeFirst(prefix);

  if (ts.isCallExpression(expression) && ts.isIdentifier(expression.expression)) {
    return [`${prefixLabel} is built from \`${getNodeText(expression, sourceFile)}\`.`];
  }

  if (ts.isArrowFunction(expression) || ts.isFunctionExpression(expression)) {
    const nestedReturn = getResolverReturnExpression(expression);
    if (!nestedReturn) {
      return [`${prefixLabel} is produced by an inline function with no detectable return value.`];
    }

    return describeReturnedPayload({
      expression: nestedReturn,
      sourceFile: expression.getSourceFile(),
      prefix,
    });
  }

  if (!ts.isObjectLiteralExpression(expression)) {
    return [`${prefixLabel} is \`${getNodeText(expression, sourceFile)}\`.`];
  }

  const keys = expression.properties
    .map((property) =>
      ts.isPropertyAssignment(property) || ts.isShorthandPropertyAssignment(property)
        ? getPropertyName(property.name ?? property.nameToken)
        : null,
    )
    .filter(Boolean);

  const steps = [
    `${prefixLabel} includes fields: ${keys.map((key) => `\`${key}\``).join(", ")}.`,
  ];

  for (const property of expression.properties) {
    if (!ts.isPropertyAssignment(property) && !ts.isShorthandPropertyAssignment(property)) {
      continue;
    }

    const propertyName = getPropertyName(property.name ?? property.nameToken);
    if (!propertyName) {
      continue;
    }

    const valueExpression = ts.isPropertyAssignment(property)
      ? property.initializer
      : property.name;

    const detail = describePropertyValue({
      propertyName,
      valueExpression,
      sourceFile,
    });
    if (detail) {
      steps.push(detail);
    }
  }

  return steps;
}

function capitalizeFirst(value) {
  if (!value) {
    return value;
  }
  return `${value[0].toUpperCase()}${value.slice(1)}`;
}

function describePropertyValue({ propertyName, valueExpression, sourceFile }) {
  const text = getNodeText(valueExpression, sourceFile);

  if (ts.isStringLiteral(valueExpression)) {
    return `Sets \`${propertyName}\` to constant string ${JSON.stringify(valueExpression.text)}.`;
  }

  if (text === "new Date().toISOString()") {
    return `Generates \`${propertyName}\` from current date using \`new Date().toISOString()\`.`;
  }

  if (text === "Math.floor(process.uptime())") {
    return `Computes \`${propertyName}\` with \`Math.floor(process.uptime())\`.`;
  }

  if (ts.isObjectLiteralExpression(valueExpression)) {
    const nestedKeys = valueExpression.properties
      .map((property) =>
        ts.isPropertyAssignment(property) || ts.isShorthandPropertyAssignment(property)
          ? getPropertyName(property.name ?? property.nameToken)
          : null,
      )
      .filter(Boolean);
    return `Builds nested \`${propertyName}\` object with fields: ${nestedKeys
      .map((key) => `\`${key}\``)
      .join(", ")}.`;
  }

  return `Sets \`${propertyName}\` from \`${text}\`.`;
}

function isHttpMethodName(value) {
  return (
    value === "get" ||
    value === "post" ||
    value === "put" ||
    value === "patch" ||
    value === "delete" ||
    value === "options" ||
    value === "head"
  );
}

function findExpressRouteHandler(callExpression) {
  for (let index = callExpression.arguments.length - 1; index >= 1; index -= 1) {
    const argument = callExpression.arguments[index];
    if (ts.isArrowFunction(argument) || ts.isFunctionExpression(argument)) {
      return argument;
    }
  }

  return null;
}

function inferExpressInputSchema(routePath, handler, sourceFile) {
  if (!handler) {
    return { schema: null, source: null };
  }

  const reqParamName = getFunctionParameterName(handler, 0);
  const handlerText = getNodeText(handler, sourceFile);
  const routeParamNames = [...routePath.matchAll(/:([a-zA-Z0-9_]+)/g)].map(
    (match) => match[1],
  );

  const queryMatchPattern = reqParamName
    ? new RegExp(`\\b${escapeRegExp(reqParamName)}\\.query\\b`)
    : null;
  const bodyMatchPattern = reqParamName
    ? new RegExp(`\\b${escapeRegExp(reqParamName)}\\.body\\b`)
    : null;
  const paramsMatchPattern = reqParamName
    ? new RegExp(`\\b${escapeRegExp(reqParamName)}\\.params\\b`)
    : null;

  const usesQuery = queryMatchPattern ? queryMatchPattern.test(handlerText) : false;
  const usesBody = bodyMatchPattern ? bodyMatchPattern.test(handlerText) : false;
  const usesParams = routeParamNames.length > 0 || (paramsMatchPattern ? paramsMatchPattern.test(handlerText) : false);

  if (!usesQuery && !usesBody && !usesParams) {
    return { schema: null, source: null };
  }

  const sections = [];

  if (usesParams) {
    if (routeParamNames.length > 0) {
      const paramsLines = routeParamNames.map(
        (paramName) => `    ${JSON.stringify(paramName)}: z.string()`,
      );
      sections.push(`  "params": z.object({\n${paramsLines.join(",\n")}\n  })`);
    } else {
      sections.push('  "params": z.unknown().optional()');
    }
  }

  if (usesQuery) {
    sections.push('  "query": z.unknown().optional()');
  }

  if (usesBody) {
    sections.push('  "body": z.unknown().optional()');
  }

  const zodExpression = `z.object({\n${sections.join(",\n")}\n})`;
  return {
    schema: {
      type: "validated",
      validator: zodExpression,
    },
    source: zodExpression,
  };
}

function inferExpressOutputSchema(handler, sourceFile, checker) {
  if (!handler) {
    return {
      schema: {
        type: "unknown",
        description: "Unable to infer output schema: route handler not found.",
      },
      source: null,
    };
  }

  const responsePayloadExpression = findResponsePayloadExpression(handler);
  if (!responsePayloadExpression) {
    return {
      schema: {
        type: "unknown",
        description: "Unable to infer output schema: no `res.send`/`res.json` payload found.",
      },
      source: null,
    };
  }

  return {
    schema:
      inferSchemaFromExpression(responsePayloadExpression, sourceFile, checker) ?? {
        type: "unknown",
      },
    source: null,
  };
}

function findResponsePayloadExpression(handler) {
  return findResponseCall(handler)?.payloadExpression ?? null;
}

function findResponseCall(handler) {
  const resParamName = getFunctionParameterName(handler, 1) ?? "res";
  let found = null;

  if (ts.isArrowFunction(handler) && ts.isCallExpression(handler.body)) {
    const directCall = getResponseCallDetails({
      callExpression: handler.body,
      responseIdentifier: resParamName,
    });
    if (directCall) {
      return directCall;
    }
  }

  traverse(handler.body, (node) => {
    if (found || !ts.isCallExpression(node)) {
      return;
    }

    const candidate = getResponseCallDetails({
      callExpression: node,
      responseIdentifier: resParamName,
    });
    if (candidate) {
      found = candidate;
    }
  });

  return found;
}

function getResponseCallDetails({ callExpression, responseIdentifier }) {
  if (!ts.isPropertyAccessExpression(callExpression.expression)) {
    return null;
  }

  const objectExpression = callExpression.expression.expression;
  if (!ts.isIdentifier(objectExpression) || objectExpression.text !== responseIdentifier) {
    return null;
  }

  const methodName = callExpression.expression.name.text;
  if (methodName !== "send" && methodName !== "json") {
    return null;
  }

  return {
    methodName,
    payloadExpression: callExpression.arguments[0] ?? null,
  };
}

function getFunctionParameterName(fnNode, index) {
  const parameter = fnNode.parameters?.[index];
  if (!parameter || !ts.isIdentifier(parameter.name)) {
    return null;
  }

  return parameter.name.text;
}

function inferOutputSchemaFromResolver(resolverExpression, sourceFile, checker) {
  if (!resolverExpression) {
    return {
      type: "unknown",
      description: "Unable to infer resolver output: missing resolver function.",
    };
  }

  const returnExpression = getResolverReturnExpression(resolverExpression);
  if (!returnExpression) {
    return {
      type: "unknown",
      description: "Unable to infer resolver output: no return expression detected.",
    };
  }

  const inferred = inferSchemaFromExpression(returnExpression, sourceFile, checker);
  return (
    inferred ?? {
      type: "unknown",
      description: "Unable to infer resolver output schema from AST.",
    }
  );
}

function getResolverReturnExpression(resolverExpression) {
  if (ts.isArrowFunction(resolverExpression)) {
    if (ts.isExpression(resolverExpression.body)) {
      return resolverExpression.body;
    }
    return findReturnExpression(resolverExpression.body);
  }

  if (ts.isFunctionExpression(resolverExpression)) {
    return findReturnExpression(resolverExpression.body);
  }

  return null;
}

function findReturnExpression(block) {
  let returned = null;

  traverse(block, (node) => {
    if (returned) {
      return;
    }

    if (ts.isReturnStatement(node) && node.expression) {
      returned = node.expression;
    }
  });

  return returned;
}

function inferSchemaFromExpression(expression, sourceFile, checker) {
  if (ts.isParenthesizedExpression(expression)) {
    return inferSchemaFromExpression(expression.expression, sourceFile, checker);
  }

  if (ts.isArrowFunction(expression) || ts.isFunctionExpression(expression)) {
    if (ts.isExpression(expression.body)) {
      return inferSchemaFromExpression(
        expression.body,
        expression.getSourceFile(),
        checker,
      );
    }

    const returnedExpression = findReturnExpression(expression.body);
    if (returnedExpression) {
      return inferSchemaFromExpression(
        returnedExpression,
        expression.getSourceFile(),
        checker,
      );
    }

    return {
      type: "unknown",
      description: "Unable to infer function output: no return expression detected.",
    };
  }

  if (
    ts.isStringLiteral(expression) ||
    ts.isNoSubstitutionTemplateLiteral(expression)
  ) {
    return {
      type: "string",
      const: expression.text,
    };
  }

  if (ts.isNumericLiteral(expression)) {
    const numericValue = Number(expression.text);
    return Number.isInteger(numericValue)
      ? { type: "integer", const: numericValue }
      : { type: "number", const: numericValue };
  }

  if (expression.kind === ts.SyntaxKind.TrueKeyword) {
    return { type: "boolean", const: true };
  }

  if (expression.kind === ts.SyntaxKind.FalseKeyword) {
    return { type: "boolean", const: false };
  }

  if (expression.kind === ts.SyntaxKind.NullKeyword) {
    return { type: "null" };
  }

  if (ts.isObjectLiteralExpression(expression)) {
    const properties = {};
    const required = [];

    for (const property of expression.properties) {
      if (!ts.isPropertyAssignment(property) && !ts.isShorthandPropertyAssignment(property)) {
        continue;
      }

      const propertyName = getPropertyName(property.name ?? property.nameToken);
      if (!propertyName) {
        continue;
      }

      const valueExpression = ts.isPropertyAssignment(property)
        ? property.initializer
        : property.name;
      const propertySchema = inferSchemaFromExpression(
        valueExpression,
        sourceFile,
        checker,
      ) ?? { type: "unknown" };

      properties[propertyName] = propertySchema;
      required.push(propertyName);
    }

    return {
      type: "object",
      additionalProperties: false,
      required,
      properties,
    };
  }

  if (ts.isArrayLiteralExpression(expression)) {
    if (expression.elements.length === 0) {
      return { type: "array", items: {} };
    }

    const firstElementSchema = inferSchemaFromExpression(
      expression.elements[0],
      sourceFile,
      checker,
    );

    return {
      type: "array",
      items: firstElementSchema ?? { type: "unknown" },
    };
  }

  if (ts.isCallExpression(expression)) {
    if (ts.isIdentifier(expression.expression)) {
      const calledDeclaration = resolveCalledDeclaration(expression.expression, checker);
      if (calledDeclaration) {
        const returnedExpression = getReturnedExpressionFromDeclaration(calledDeclaration);
        if (returnedExpression) {
          return inferSchemaFromExpression(
            returnedExpression.node,
            returnedExpression.sourceFile,
            checker,
          );
        }
      }
    }

    if (
      ts.isPropertyAccessExpression(expression.expression) &&
      expression.expression.name.text === "toISOString"
    ) {
      return {
        type: "string",
        format: "date-time",
      };
    }

    if (
      ts.isPropertyAccessExpression(expression.expression) &&
      ts.isIdentifier(expression.expression.expression) &&
      expression.expression.expression.text === "Math" &&
      expression.expression.name.text === "floor"
    ) {
      return {
        type: "integer",
        minimum: 0,
      };
    }

    const text = getNodeText(expression, sourceFile);
    if (text.includes("process.uptime()")) {
      return {
        type: "number",
        minimum: 0,
      };
    }

    return {
      type: "unknown",
      source: text,
    };
  }

  if (ts.isPropertyAccessExpression(expression)) {
    const propertyName = expression.name.text;
    if (propertyName === "rss" || propertyName === "heapTotal" || propertyName === "heapUsed") {
      return {
        type: "integer",
        minimum: 0,
      };
    }

    return {
      type: "unknown",
      source: getNodeText(expression, sourceFile),
    };
  }

  if (ts.isIdentifier(expression)) {
    const resolved = resolveExpression(expression, sourceFile, checker);
    if (
      resolved?.declaration &&
      ts.isVariableDeclaration(resolved.declaration) &&
      resolved.declaration.initializer
    ) {
      return inferSchemaFromExpression(
        resolved.declaration.initializer,
        resolved.sourceFile,
        checker,
      );
    }
  }

  return {
    type: "unknown",
    source: getNodeText(expression, sourceFile),
  };
}

function resolveCalledDeclaration(identifier, checker) {
  const symbol = checker.getSymbolAtLocation(identifier);
  if (!symbol) {
    return null;
  }

  const target =
    symbol.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(symbol) : symbol;
  const declaration = target.declarations?.[0];
  if (!declaration) {
    return null;
  }

  if (
    (ts.isFunctionDeclaration(declaration) ||
      ts.isMethodDeclaration(declaration) ||
      ts.isFunctionExpression(declaration) ||
      ts.isArrowFunction(declaration)) &&
    declaration.getSourceFile()
  ) {
    return {
      declaration,
      sourceFile: declaration.getSourceFile(),
    };
  }

  if (
    ts.isVariableDeclaration(declaration) &&
    declaration.initializer &&
    declaration.getSourceFile()
  ) {
    return {
      declaration: declaration.initializer,
      sourceFile: declaration.getSourceFile(),
    };
  }

  return null;
}

function getReturnedExpressionFromDeclaration(resolved) {
  const { declaration, sourceFile } = resolved;

  if (ts.isArrowFunction(declaration)) {
    if (ts.isExpression(declaration.body)) {
      return { node: declaration.body, sourceFile };
    }
    const returned = findReturnExpression(declaration.body);
    return returned ? { node: returned, sourceFile } : null;
  }

  if (
    ts.isFunctionDeclaration(declaration) ||
    ts.isFunctionExpression(declaration) ||
    ts.isMethodDeclaration(declaration)
  ) {
    if (!declaration.body) {
      return null;
    }
    const returned = findReturnExpression(declaration.body);
    return returned ? { node: returned, sourceFile } : null;
  }

  return null;
}

function getRouterCallExpression(node) {
  if (
    ts.isCallExpression(node) &&
    ts.isPropertyAccessExpression(node.expression) &&
    node.expression.name.text === "router"
  ) {
    return node;
  }

  return null;
}

function resolveExpression(expression, sourceFile, checker) {
  if (ts.isIdentifier(expression)) {
    const symbol = checker.getSymbolAtLocation(expression);
    if (!symbol) {
      return null;
    }

    const target = ts.SymbolFlags.Alias
      ? symbol.flags & ts.SymbolFlags.Alias
        ? checker.getAliasedSymbol(symbol)
        : symbol
      : symbol;
    const declaration = target.declarations?.[0];

    if (!declaration) {
      return null;
    }

    if (
      ts.isVariableDeclaration(declaration) &&
      declaration.initializer &&
      declaration.getSourceFile()
    ) {
      return {
        node: declaration.initializer,
        declaration,
        sourceFile: declaration.getSourceFile(),
      };
    }

    return null;
  }

  return {
    node: expression,
    declaration: null,
    sourceFile,
  };
}

function readDescriptionFromMeta(metaExpression) {
  if (!metaExpression || !ts.isObjectLiteralExpression(metaExpression)) {
    return null;
  }

  for (const property of metaExpression.properties) {
    if (!ts.isPropertyAssignment(property)) {
      continue;
    }

    const propertyName = getPropertyName(property.name);
    if (propertyName !== "description") {
      continue;
    }

    if (ts.isStringLiteral(property.initializer)) {
      return property.initializer.text.trim();
    }
  }

  return null;
}

function readDescriptionFromMetaText(expressionText) {
  if (!expressionText) {
    return null;
  }

  const match = expressionText.match(
    /\.meta\(\s*\{[\s\S]*?\bdescription\s*:\s*["'`]([^"'`]+)["'`]/,
  );
  return match?.[1]?.trim() || null;
}

function getDeclarationDescription(declaration) {
  if (!declaration) {
    return null;
  }

  const sourceFile = declaration.getSourceFile();
  const commentRangeCandidates = [declaration.pos];
  if (declaration.parent) {
    commentRangeCandidates.push(declaration.parent.pos);
  }
  if (declaration.parent?.parent) {
    commentRangeCandidates.push(declaration.parent.parent.pos);
  }

  let ranges = [];
  for (const candidate of commentRangeCandidates) {
    const candidateRanges =
      ts.getLeadingCommentRanges(sourceFile.text, candidate) ?? [];
    if (candidateRanges.length > 0) {
      ranges = candidateRanges;
      break;
    }
  }

  if (!ranges || ranges.length === 0) {
    return null;
  }

  const nearest = ranges[ranges.length - 1];
  const raw = sourceFile.text.slice(nearest.pos, nearest.end);
  if (!raw.startsWith("/**")) {
    return null;
  }

  const cleaned = raw
    .replace(/^\/\*\*[\r\n]?/, "")
    .replace(/\*\/$/, "")
    .split("\n")
    .map((line) => line.replace(/^\s*\*\s?/, "").trim())
    .filter((line) => line.length > 0 && !line.startsWith("@"));

  return cleaned[0] ?? null;
}

function getLeadingJsDocDescription(sourceFile, position, fallbackPositions = []) {
  const candidates = [position, ...fallbackPositions.filter((value) => typeof value === "number")];

  for (const candidatePosition of candidates) {
    const ranges = ts.getLeadingCommentRanges(sourceFile.text, candidatePosition) ?? [];
    if (ranges.length === 0) {
      continue;
    }

    const nearest = ranges[ranges.length - 1];
    const raw = sourceFile.text.slice(nearest.pos, nearest.end);
    if (!raw.startsWith("/**")) {
      continue;
    }

    const cleaned = raw
      .replace(/^\/\*\*[\r\n]?/, "")
      .replace(/\*\/$/, "")
      .split("\n")
      .map((line) => line.replace(/^\s*\*\s?/, "").trim())
      .filter((line) => line.length > 0 && !line.startsWith("@"));

    if (cleaned.length > 0) {
      return cleaned[0];
    }
  }

  return null;
}

function getPropertyName(nameNode) {
  if (!nameNode) {
    return null;
  }

  if (ts.isIdentifier(nameNode)) {
    return nameNode.text;
  }
  if (ts.isStringLiteral(nameNode)) {
    return nameNode.text;
  }
  if (ts.isNumericLiteral(nameNode)) {
    return nameNode.text;
  }

  return null;
}

function getPropertyInitializer(propertyNode) {
  if (ts.isPropertyAssignment(propertyNode)) {
    return propertyNode.initializer;
  }

  if (ts.isShorthandPropertyAssignment(propertyNode)) {
    return propertyNode.name;
  }

  return null;
}

function getNodeText(node, sourceFile) {
  return sourceFile.text.slice(node.getStart(sourceFile), node.getEnd()).trim();
}

function groupRoutesByRouter(routeEntries) {
  const routesByRouter = new Map();

  for (const routeEntry of routeEntries) {
    const routerName = getRouterNameFromRoute(routeEntry.route);
    const group = routesByRouter.get(routerName) ?? [];
    group.push(routeEntry);
    routesByRouter.set(routerName, group);
  }

  return new Map(
    [...routesByRouter.entries()].sort(([left], [right]) => left.localeCompare(right)),
  );
}

function clearGeneratedRouterFiles(directoryPath) {
  const entries = readdirSync(directoryPath, { withFileTypes: true });

  for (const entry of entries) {
    if (!entry.isFile()) {
      continue;
    }

    if (!entry.name.endsWith(".md")) {
      continue;
    }

    unlinkSync(resolve(directoryPath, entry.name));
  }
}

function removeDirectoryIfEmpty(directoryPath) {
  const entries = readdirSync(directoryPath, { withFileTypes: true });
  if (entries.length === 0) {
    rmdirSync(directoryPath);
  }
}

function renderTrpcIndexMarkdown({ routerFileEntries, totalRouteCount }) {
  const orderedEntries = [...routerFileEntries].sort((left, right) =>
    left.routerName.localeCompare(right.routerName),
  );
  const lines = [];

  lines.push("# API Reference (Mini Swagger) - shared/trpc");
  lines.push("");
  lines.push(
    "> Auto-generated from [`libs/shared/trpc/src/lib/app-router.ts`](../src/lib/app-router.ts) by `pnpm grm-api:docs:generate`.",
  );
  lines.push("> Do not edit this file manually.");
  lines.push("");
  lines.push("## Scope");
  lines.push("");
  lines.push(
    "- This document covers tRPC routes implemented in [`libs/shared/trpc`](../) and exported via `appRouter`.",
  );
  lines.push(
    "- One file is generated per top-level tRPC router namespace.",
  );
  lines.push(
    "- Non-tRPC Express routes are documented in [`apps/gourmy-api/docs/http-api-reference.md`](../../../../apps/gourmy-api/docs/http-api-reference.md).",
  );
  lines.push("");
  lines.push("## Generated Router Files");
  lines.push("");
  lines.push(`Total routes: **${totalRouteCount}**`);
  lines.push("");
  lines.push("| Router | File | Procedures |");
  lines.push("| --- | --- | --- |");

  for (const entry of orderedEntries) {
    const routerLabel = entry.routerName === "root" ? "`root`" : `\`${entry.routerName}\``;
    lines.push(
      `| ${routerLabel} | [${entry.routerName}](${entry.relativePathFromIndex}) | ${entry.routeCount} |`,
    );
  }

  return `${lines.join("\n").trimEnd()}\n`;
}

function renderApiTrpcLinkMarkdown({ hasHttpRoutes }) {
  const lines = [];

  lines.push("# API Reference - gourmy-api");
  lines.push("");
  lines.push(
    "The tRPC route definitions and contracts are documented near their implementation in [`shared/trpc`](../../../libs/shared/trpc).",
  );
  lines.push("");
  lines.push(
    "- tRPC API reference: [`libs/shared/trpc/docs/api-reference.md`](../../../libs/shared/trpc/docs/api-reference.md)",
  );
  if (hasHttpRoutes) {
    lines.push(
      "- HTTP (non-tRPC) API reference: [`apps/gourmy-api/docs/http-api-reference.md`](./http-api-reference.md)",
    );
  }

  return `${lines.join("\n").trimEnd()}\n`;
}

function renderHttpMarkdown(httpRoutes) {
  const lines = [];

  lines.push("# HTTP API - non-tRPC routes");
  lines.push("");
  lines.push(
    `> Auto-generated from [\`apps/gourmy-api/src/app.ts\`](../src/app.ts) by \`pnpm grm-api:docs:generate\`.`,
  );
  lines.push("> Do not edit this file manually.");
  lines.push("");
  lines.push("## Route Catalog");
  lines.push("");
  lines.push("| Route | Kind | Description |");
  lines.push("| --- | --- | --- |");

  for (const route of httpRoutes) {
    lines.push(
      `| \`${route.route}\` | ${route.kind} | ${escapePipes(route.description)} |`,
    );
  }

  lines.push("");
  lines.push("## Endpoints");
  lines.push("");

  for (const route of httpRoutes) {
    lines.push(`### \`${route.route}\``);
    lines.push("");
    lines.push("#### Flow");
    lines.push("");
    route.flow.forEach((step, index) => {
      lines.push(`${index + 1}. ${step}`);
    });
    lines.push("");
    lines.push("#### Input schema (Zod)");
    lines.push("");
    if (!route.inputSchema) {
      lines.push("Aucun input disponible pour cette ressource");
      lines.push("");
    } else {
      lines.push("```ts");
      lines.push(getInputZodSchema(route));
      lines.push("```");
      lines.push("");
    }

    lines.push("#### Output schema (Zod)");
    lines.push("");
    lines.push("```ts");
    lines.push(getOutputZodSchema(route));
    lines.push("```");
    lines.push("");
  }

  return `${lines.join("\n").trimEnd()}\n`;
}

function renderRouterMarkdown(routerName, routes) {
  const lines = [];

  lines.push(`# Router API - ${routerName}`);
  lines.push("");
  lines.push(
    `> Auto-generated from [\`libs/shared/trpc/src/lib/app-router.ts\`](../../src/lib/app-router.ts) by \`pnpm grm-api:docs:generate\`.`,
  );
  lines.push("> Do not edit this file manually.");
  lines.push("");
  lines.push("## Route Catalog");
  lines.push("");
  lines.push("| Procedure | Full Route | Kind | Description |");
  lines.push("| --- | --- | --- | --- |");

  for (const route of routes) {
    const procedurePath = getProcedurePathForRouter(route.route, routerName);
    lines.push(
      `| \`${procedurePath}\` | \`${route.route}\` | ${route.kind} | ${escapePipes(route.description)} |`,
    );
  }

  lines.push("");
  lines.push("## Endpoints");
  lines.push("");

  for (const route of routes) {
    const procedurePath = getProcedurePathForRouter(route.route, routerName);
    lines.push(`### \`${procedurePath}\` (${route.kind})`);
    lines.push("");
    lines.push("Full route:");
    lines.push(`- \`${route.route}\``);
    lines.push("");
    lines.push("#### Flow");
    lines.push("");
    route.flow.forEach((step, index) => {
      lines.push(`${index + 1}. ${step}`);
    });
    lines.push("");
    lines.push("#### Input schema (Zod)");
    lines.push("");
    if (!route.inputSchema) {
      lines.push("Aucun input disponible pour cette ressource");
      lines.push("");
    } else {
      lines.push("```ts");
      lines.push(getInputZodSchema(route));
      lines.push("```");
      lines.push("");
    }

    lines.push("#### Output schema (Zod)");
    lines.push("");
    lines.push("```ts");
    lines.push(getOutputZodSchema(route));
    lines.push("```");
    lines.push("");
  }

  return `${lines.join("\n").trimEnd()}\n`;
}

function getRouterNameFromRoute(routePath) {
  const firstSeparatorIndex = routePath.indexOf(".");
  if (firstSeparatorIndex === -1) {
    return "root";
  }

  return routePath.slice(0, firstSeparatorIndex);
}

function getProcedurePathForRouter(routePath, routerName) {
  if (routerName === "root") {
    return routePath;
  }

  const prefix = `${routerName}.`;
  return routePath.startsWith(prefix) ? routePath.slice(prefix.length) : routePath;
}

function toRouterFileName(routerName) {
  return routerName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "") || "root";
}

function getInputZodSchema(route) {
  if (route.inputSchemaSource) {
    return route.inputSchemaSource;
  }

  if (!route.inputSchema) {
    return "z.void()";
  }

  return schemaToZod(route.inputSchema);
}

function getOutputZodSchema(route) {
  if (route.outputSchemaSource) {
    return route.outputSchemaSource;
  }

  return schemaToZod(route.outputSchema);
}

function schemaToZod(schema, indentLevel = 0) {
  if (!schema || typeof schema !== "object") {
    return "z.unknown()";
  }

  if (schema.type === "validated" && typeof schema.validator === "string") {
    return schema.validator;
  }

  if (schema.type === "null") {
    return "z.null()";
  }

  if (schema.type === "string") {
    if (Object.hasOwn(schema, "const")) {
      return `z.literal(${JSON.stringify(schema.const)})`;
    }

    let base = "z.string()";
    if (schema.format === "date-time") {
      base += ".datetime()";
    }
    return base;
  }

  if (schema.type === "boolean") {
    if (Object.hasOwn(schema, "const")) {
      return `z.literal(${schema.const ? "true" : "false"})`;
    }
    return "z.boolean()";
  }

  if (schema.type === "integer" || schema.type === "number") {
    let base = "z.number()";
    if (schema.type === "integer") {
      base += ".int()";
    }
    if (typeof schema.minimum === "number") {
      base += `.min(${schema.minimum})`;
    }
    if (typeof schema.maximum === "number") {
      base += `.max(${schema.maximum})`;
    }
    if (Object.hasOwn(schema, "const")) {
      base += `.refine((value) => value === ${schema.const}, "Expected ${schema.const}")`;
    }
    return base;
  }

  if (schema.type === "array") {
    return `z.array(${schemaToZod(schema.items, indentLevel)})`;
  }

  if (schema.type === "object") {
    const properties = schema.properties ?? {};
    const required = new Set(Array.isArray(schema.required) ? schema.required : []);
    const entries = Object.entries(properties);

    if (entries.length === 0) {
      return "z.object({})";
    }

    const indent = "  ".repeat(indentLevel);
    const childIndent = "  ".repeat(indentLevel + 1);
    const lines = entries.map(([propertyName, propertySchema]) => {
      const propertyZod = schemaToZod(propertySchema, indentLevel + 1);
      const suffix = required.has(propertyName) ? "" : ".optional()";
      return `${childIndent}${JSON.stringify(propertyName)}: ${propertyZod}${suffix}`;
    });

    return `z.object({\n${lines.join(",\n")}\n${indent}})`;
  }

  return "z.unknown()";
}

function escapePipes(value) {
  return String(value).replaceAll("|", "\\|");
}

function getNodeIdentity(node) {
  const sourceFile = node.getSourceFile?.();
  if (!sourceFile) {
    return null;
  }
  return `${sourceFile.fileName}:${node.pos}:${node.end}`;
}

function traverse(node, visitor) {
  visitor(node);
  ts.forEachChild(node, (child) => traverse(child, visitor));
}

function toWorkspacePath(absolutePath) {
  return absolutePath.replace(`${workspaceRoot}/`, "");
}

function fail(message) {
  console.error(`ERROR: ${message}`);
  process.exit(1);
}

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
