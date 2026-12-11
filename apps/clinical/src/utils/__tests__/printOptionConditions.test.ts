import type { PrintOption } from '@bahmni/widgets';
import { filterPrintOptionsByCondition } from '../printOptionConditions';

const opt = (templateId: string, condition?: string): PrintOption => ({
  templateId,
  translationKey: templateId,
  condition,
});

const context = {
  patient: { gender: 'F' },
  program: { attributes: { PROGRAM_COUNTRY: 'UK' } },
};

describe('filterPrintOptionsByCondition', () => {
  it('keeps options without a condition', async () => {
    const result = await filterPrintOptionsByCondition([opt('A')], context);
    expect(result.map((o) => o.templateId)).toEqual(['A']);
  });

  it('keeps only options whose condition is truthy', async () => {
    const result = await filterPrintOptionsByCondition(
      [
        opt('UK_DOC', "program.attributes.PROGRAM_COUNTRY = 'UK'"),
        opt('US_DOC', "program.attributes.PROGRAM_COUNTRY = 'US'"),
        opt('MULTI', "program.attributes.PROGRAM_COUNTRY in ['UK','US']"),
      ],
      context,
    );
    expect(result.map((o) => o.templateId)).toEqual(['UK_DOC', 'MULTI']);
  });

  it('hides conditional options when program context is missing', async () => {
    const result = await filterPrintOptionsByCondition(
      [opt('UK_DOC', "program.attributes.PROGRAM_COUNTRY = 'UK'"), opt('ALL')],
      { patient: {} },
    );
    expect(result.map((o) => o.templateId)).toEqual(['ALL']);
  });

  it('hides options with an invalid expression', async () => {
    const spy = jest.spyOn(console, 'error').mockImplementation(() => {});
    const result = await filterPrintOptionsByCondition(
      [opt('BAD', '((')],
      context,
    );
    expect(result).toEqual([]);
    spy.mockRestore();
  });
});
