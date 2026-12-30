import { SessionResponse } from '../privilegeService/models';

export interface LoginCredentials {
  username: string;
  password: string;
}

/**
 * The /session payload as returned to a login attempt. Unlike the shared
 * SessionResponse, `authenticated` is always present here: OpenMRS answers
 * wrong credentials with HTTP 200 and `authenticated: false`.
 */
export interface LoginSessionResponse extends SessionResponse {
  authenticated: boolean;
  sessionId?: string;
}

/**
 * Whether the current browser session is authenticated, and whether that
 * session already has a login location attached.
 */
export interface SessionLocationState {
  authenticated: boolean;
  hasLocation: boolean;
}

export type SessionStatus = 'authenticated' | 'expired' | 'unknown';
