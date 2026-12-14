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
    const { options: result } = await filterPrintOptionsByCondition(
      [opt('A')],
      context,
    );
    expect(result.map((o) => o.templateId)).toEqual(['A']);
  });

  it('keeps only options whose condition is truthy', async () => {
    const { options: result } = await filterPrintOptionsByCondition(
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
    const { options: result } = await filterPrintOptionsByCondition(
      [opt('UK_DOC', "program.attributes.PROGRAM_COUNTRY = 'UK'"), opt('ALL')],
      { patient: {} },
    );
    expect(result.map((o) => o.templateId)).toEqual(['ALL']);
  });

  it('hides options with an invalid expression and reports them', async () => {
    const { options, invalid } = await filterPrintOptionsByCondition(
      [opt('BAD', '(('), opt('OK')],
      context,
    );
    expect(options.map((o) => o.templateId)).toEqual(['OK']);
    expect(invalid).toEqual(['BAD']);
  });

  it('reports nothing invalid when all conditions are valid', async () => {
    const { invalid } = await filterPrintOptionsByCondition(
      [opt('UK_DOC', "program.attributes.PROGRAM_COUNTRY = 'UK'")],
      context,
    );
    expect(invalid).toEqual([]);
  });
});
