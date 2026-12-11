import type { PrintOption } from '@bahmni/widgets';
import jsonata from 'jsonata';

const compiledCache = new Map<string, jsonata.Expression>();

const getCompiled = (condition: string) => {
  let compiled = compiledCache.get(condition);
  if (!compiled) {
    compiled = jsonata(condition);
    compiledCache.set(condition, compiled);
  }
  return compiled;
};

export const filterPrintOptionsByCondition = async (
  options: PrintOption[],
  context: Record<string, unknown>,
): Promise<PrintOption[]> => {
  const results = await Promise.all(
    options.map(async (option) => {
      if (!option.condition?.trim()) return true;
      try {
        return Boolean(await getCompiled(option.condition).evaluate(context));
      } catch (error) {
        // eslint-disable-next-line no-console
        console.error(
          `Invalid print option condition for "${option.templateId}":`,
          error,
        );
        return false;
      }
    }),
  );
  return options.filter((_, index) => results[index]);
};
