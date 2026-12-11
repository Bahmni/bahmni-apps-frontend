// Global property key for enabling audit logging
export const AUDIT_LOG_APP_PROPERTY = 'bahmni.enableAuditLog';

// Read global properties through the module-scoped, allow-listed Bahmni
// settings endpoint instead of the bahmni-core /sql/globalproperty endpoint.
export { APP_SETTINGS_URL } from '../constants/app';
