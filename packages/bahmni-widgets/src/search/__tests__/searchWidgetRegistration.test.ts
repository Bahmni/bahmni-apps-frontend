import { getSearchWidget } from '../index';
import '../searchPatient';

describe('search widget registration', () => {
  it.each(['apiList', 'commonSearch', 'defaultSearch'])(
    'registers the %s handler',
    (key) => {
      expect(getSearchWidget(key)).toBeDefined();
    },
  );

  it('does not register an unknown handler', () => {
    expect(getSearchWidget('notAHandler')).toBeUndefined();
  });
});
