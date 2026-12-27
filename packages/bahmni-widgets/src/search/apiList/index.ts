import { registerSearchWidget } from '../registry';
import ApiListWidget from './ApiListWidget';

registerSearchWidget({
  key: 'apiList',
  component: ApiListWidget,
});

export { default as ApiListWidget } from './ApiListWidget';
