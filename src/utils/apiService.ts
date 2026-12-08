import { AudienceLevel, Feedback, Mode } from '../types';
import { getToken } from './auth';
import type { VocalMetrics } from './localSpeech';

// Base URL for all API endpoints
const backendUrl = import.meta.env.DEV
  ? 'http://localhost:5000/api'
  : `${window.location.origin}/api`;

export const authenticatedRequest = (path: string, init?: RequestInit) => {
  const headers = new Headers(init?.headers);
  const token = getToken();
  if (token) headers.set('Authorization', `Bearer ${token}`);
  return fetch(`${backendUrl}${path}`, { ...init, headers });
};

/**
 * Signup a new user and receive a JWT token
 */
export const signup = async (
  email: string,
  password: string
): Promise<{ token: string; message: string }> => {
  const res = await fetch(`${backendUrl}/signup`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password })
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || 'Signup failed');
  return data;
};

/**
 * Login an existing user and receive a JWT token
 */
export const login = async (
  email: string,
  password: string
): Promise<{ token: string; message: string }> => {
  const res = await fetch(`${backendUrl}/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password })
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || 'Login failed');
  return data;
};

interface AnalyzeOpts {
  message?: string;
  audienceLevel: AudienceLevel;
  mode: Mode;
  sessionId: string;
  summarize?: boolean;
  transcriptSoFar?: string;
  vocalDelivery?: VocalMetrics;
  bodyLanguage?: { postureScore: number | null; cameraFacingScore?: number | null; handGestureRate: number; headNodCount: number };
}

/**
 * Send transcript (or teacher summary) to the /analyze endpoint
 */
export const analyzeContent = async ({
  message,
  audienceLevel,
  mode,
  sessionId,
  summarize,
  transcriptSoFar,
  vocalDelivery,
  bodyLanguage,
}: AnalyzeOpts): Promise<{ message: string; feedback: Feedback }> => {
  const body: AnalyzeOpts = { audienceLevel, mode, sessionId, message, vocalDelivery, bodyLanguage };
  if (summarize) {
    body.summarize = true;
    body.transcriptSoFar = transcriptSoFar;
  } else {
    body.message = message;
  }
  const res = await authenticatedRequest('/analyze', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  });
  if (!res.ok) {
    let errorMessage = 'Analysis failed';
    try {
      const errorData = await res.json();
      errorMessage = errorData.details || errorData.error || errorData.message || errorMessage;
    } catch {
      // Ignore JSON parse failures and fall back to the generic message.
    }
    throw new Error(errorMessage);
  }
  return res.json() as Promise<{ message: string; feedback: Feedback }>;
};
