/**
 * Règles ESLint personnalisées
 */

module.exports = {
  "no-this-in-object-methods": {
    meta: {
      type: "problem",
      docs: {
        description: "Interdit l'utilisation de 'this' dans les méthodes d'objets JavaScript",
        category: "Possible Errors",
      },
      messages: {
        noThisInObjectMethod: "Évitez 'this.{{property}}' dans un objet JavaScript. Utilisez le nom de l'objet explicitement.",
      },
    },
    create(context) {
      return {
        MemberExpression(node) {
          // Détecte this.quelquechose
          if (node.object.type === "ThisExpression") {
            // Vérifie si on est dans une fonction qui est propriété d'un objet
            let parent = node.parent;
            let isInObjectMethod = false;

            // Remonte l'AST pour voir si on est dans une méthode d'objet
            while (parent) {
              // Support pour les Property avec method: true (ES6 method syntax)
              if (parent.type === "Property" && parent.method === true) {
                isInObjectMethod = true;
                break;
              }

              // Support pour les Property avec function expression
              if (parent.type === "Property" && parent.method === false) {
                // C'est une propriété avec une fonction comme valeur
                if (parent.value &&
                    (parent.value.type === "FunctionExpression" ||
                     parent.value.type === "ArrowFunctionExpression")) {
                  isInObjectMethod = true;
                  break;
                }
              }

              parent = parent.parent;
            }

            if (isInObjectMethod) {
              context.report({
                node,
                messageId: "noThisInObjectMethod",
                data: {
                  property: node.property.name || "property",
                },
              });
            }
          }
        }
      };
    },
  },
  "require-complete-jsdoc": {
    meta: {
      type: "problem",
      docs: {
        description: "Enforce complete JSDoc on classes, functions/methods, and variables",
        category: "Best Practices",
      },
      messages: {
        missingJSDoc:
          "Missing JSDoc for {{kind}} '{{name}}'. Add description, usage, and limits.",
        missingDescription:
          "JSDoc for {{kind}} '{{name}}' must include a description line.",
        missingUsage:
          "JSDoc for {{kind}} '{{name}}' must include usage context (for example a 'Usage' section or '@example').",
        missingLimits:
          "JSDoc for {{kind}} '{{name}}' must include limits/constraints.",
        nonEnglishJSDoc:
          "JSDoc for {{kind}} '{{name}}' must be written in English.",
        missingParams:
          "JSDoc for {{kind}} '{{name}}' must include one @param per parameter (expected {{expected}}, found {{actual}}).",
        missingReturns:
          "JSDoc for {{kind}} '{{name}}' must include @returns.",
      },
    },
    create(context) {
      const sourceCode = context.sourceCode ?? context.getSourceCode();
      const usagePattern = /(@example\b|@usage\b|(^|\n)\s*usage\b)/i;
      const limitsPattern =
        /(@limits?\b|@constraints?\b|(^|\n)\s*limits?\b|(^|\n)\s*constraints?\b|(^|\n)\s*restrictions?\b)/i;
      const nonEnglishCharactersPattern = /[àâäæçéèêëîïôœùûüÿ]/i;
      const nonEnglishWordsPattern =
        /\b(utilisation|utiliser|limites?|contraintes?|fran[cç]ais|aucune|donn[ée]es|requ[êe]te|r[ée]ponse|retourne|d[ée]finit)\b/i;
      const exportedVariableNames = getExportedVariableNames();

      function report(node, messageId, data) {
        context.report({ node, messageId, data });
      }

      function getNodeName(node) {
        if (node.type === "ClassDeclaration" || node.type === "FunctionDeclaration") {
          return node.id?.name ?? "<anonymous>";
        }

        if (node.type === "MethodDefinition") {
          if (node.kind === "constructor") {
            return "constructor";
          }

          if (node.key?.type === "Identifier") {
            return node.key.name;
          }

          if (node.key?.type === "PrivateIdentifier") {
            return `#${node.key.name}`;
          }

          if (node.key?.type === "Literal") {
            return String(node.key.value);
          }

          return "<computed>";
        }

        if (node.type === "VariableDeclaration") {
          const names = node.declarations
            .flatMap((declaration) => getBindingNames(declaration.id))
            .filter(Boolean);

          return names.length > 0 ? names.join(", ") : "<anonymous>";
        }

        return "<unknown>";
      }

      function getBindingNames(pattern) {
        if (!pattern) {
          return [];
        }

        if (pattern.type === "Identifier") {
          return [pattern.name];
        }

        if (pattern.type === "RestElement") {
          return getBindingNames(pattern.argument);
        }

        if (pattern.type === "AssignmentPattern") {
          return getBindingNames(pattern.left);
        }

        if (pattern.type === "ArrayPattern") {
          return pattern.elements.flatMap((element) => getBindingNames(element));
        }

        if (pattern.type === "ObjectPattern") {
          return pattern.properties.flatMap((property) => {
            if (property.type === "RestElement") {
              return getBindingNames(property.argument);
            }

            return getBindingNames(property.value);
          });
        }

        return [];
      }

      function getDeclarationStart(node) {
        const candidates = [node];

        if (
          node.parent &&
          (node.parent.type === "ExportNamedDeclaration" ||
            node.parent.type === "ExportDefaultDeclaration") &&
          node.parent.declaration === node
        ) {
          candidates.push(node.parent);
        }

        if (node.decorators?.length) {
          candidates.push(...node.decorators);
        }

        return Math.min(...candidates.map((candidate) => candidate.range[0]));
      }

      function getNearestJSDocComment(node) {
        const declarationStart = getDeclarationStart(node);
        const comments = sourceCode
          .getAllComments()
          .filter(
            (comment) =>
              comment.type === "Block" &&
              comment.value.startsWith("*") &&
              comment.range[1] <= declarationStart,
          );

        if (comments.length === 0) {
          return null;
        }

        const comment = comments[comments.length - 1];
        const between = sourceCode.text.slice(comment.range[1], declarationStart);
        const lineGap = node.loc.start.line - comment.loc.end.line;

        if (!/^\s*$/.test(between) || lineGap > 1) {
          return null;
        }

        return comment;
      }

      function getJSDocContent(comment) {
        return comment.value
          .split("\n")
          .map((line) => line.replace(/^\s*\* ?/, "").trimEnd())
          .join("\n")
          .trim();
      }

      function hasDescription(jsdocText) {
        return jsdocText
          .split("\n")
          .map((line) => line.trim())
          .some((line) => line.length > 0 && !line.startsWith("@"));
      }

      function validateBaseJSDoc(node, kind, name) {
        const comment = getNearestJSDocComment(node);

        if (!comment) {
          report(node, "missingJSDoc", { kind, name });
          return null;
        }

        const jsdocText = getJSDocContent(comment);

        if (!hasDescription(jsdocText)) {
          report(node, "missingDescription", { kind, name });
        }

        if (!usagePattern.test(jsdocText)) {
          report(node, "missingUsage", { kind, name });
        }

        if (!limitsPattern.test(jsdocText)) {
          report(node, "missingLimits", { kind, name });
        }

        if (
          nonEnglishCharactersPattern.test(jsdocText) ||
          nonEnglishWordsPattern.test(jsdocText)
        ) {
          report(node, "nonEnglishJSDoc", { kind, name });
        }

        return jsdocText;
      }

      function validateFunctionTags(node, kind, name, jsdocText) {
        const functionNode = node.type === "MethodDefinition" ? node.value : node;
        const expectedParams = functionNode.params.length;
        const actualParams = (jsdocText.match(/@param\b/g) || []).length;

        if (actualParams < expectedParams) {
          report(node, "missingParams", {
            kind,
            name,
            expected: String(expectedParams),
            actual: String(actualParams),
          });
        }

        const isConstructor = node.type === "MethodDefinition" && node.kind === "constructor";
        const isSetter = node.type === "MethodDefinition" && node.kind === "set";

        if (!isConstructor && !isSetter && !/@returns?\b/.test(jsdocText)) {
          report(node, "missingReturns", { kind, name });
        }
      }

      function shouldSkipVariableDeclaration(node) {
        if (node.declarations.length === 0) {
          return true;
        }

        const parentType = node.parent?.type;
        const isLoopVariable =
          parentType === "ForStatement" ||
          parentType === "ForInStatement" ||
          parentType === "ForOfStatement"

        if (isLoopVariable) {
          return true;
        }

        if (!isTopLevelVariableDeclaration(node)) {
          return true;
        }

        return !isExportedVariableDeclaration(node);
      }

      function isTopLevelVariableDeclaration(node) {
        const parentType = node.parent?.type;
        return parentType === "Program" || parentType === "ExportNamedDeclaration";
      }

      function isExportedVariableDeclaration(node) {
        if (node.parent?.type === "ExportNamedDeclaration") {
          return true;
        }

        const declaredNames = node.declarations.flatMap((declaration) =>
          getBindingNames(declaration.id),
        );

        return declaredNames.some((name) => exportedVariableNames.has(name));
      }

      function getExportedVariableNames() {
        const names = new Set();
        const programBody = sourceCode.ast?.body ?? [];

        for (const statement of programBody) {
          if (statement.type !== "ExportNamedDeclaration") {
            continue;
          }

          const declaration = statement.declaration;
          if (declaration?.type === "VariableDeclaration") {
            for (const declarator of declaration.declarations) {
              for (const name of getBindingNames(declarator.id)) {
                names.add(name);
              }
            }
          }

          for (const specifier of statement.specifiers ?? []) {
            if (specifier.type === "ExportSpecifier" && specifier.local?.type === "Identifier") {
              names.add(specifier.local.name);
            }
          }
        }

        return names;
      }

      return {
        ClassDeclaration(node) {
          const name = getNodeName(node);
          validateBaseJSDoc(node, "class", name);
        },
        FunctionDeclaration(node) {
          const name = getNodeName(node);
          const jsdocText = validateBaseJSDoc(node, "function", name);
          if (jsdocText) {
            validateFunctionTags(node, "function", name, jsdocText);
          }
        },
        MethodDefinition(node) {
          const name = getNodeName(node);
          const kind = node.kind === "constructor" ? "constructor" : "method";
          const jsdocText = validateBaseJSDoc(node, kind, name);
          if (jsdocText) {
            validateFunctionTags(node, kind, name, jsdocText);
          }
        },
        VariableDeclaration(node) {
          if (shouldSkipVariableDeclaration(node)) {
            return;
          }

          const name = getNodeName(node);
          validateBaseJSDoc(node, "variable", name);
        },
      };
    },
  },
};
