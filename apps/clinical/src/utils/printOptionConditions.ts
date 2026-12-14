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

export interface PrintOptionFilterResult {
  options: PrintOption[];
  invalid: string[];
}
export const filterPrintOptionsByCondition = async (
  options: PrintOption[],
  context: Record<string, unknown>,
): Promise<PrintOptionFilterResult> => {
  const invalid: string[] = [];
  const results = await Promise.all(
    options.map(async (option) => {
      if (!option.condition?.trim()) return true;
      try {
        return Boolean(await getCompiled(option.condition).evaluate(context));
      } catch {
        invalid.push(option.templateId);
        return false;
      }
    }),
  );
  return { options: options.filter((_, i) => results[i]), invalid };
};
