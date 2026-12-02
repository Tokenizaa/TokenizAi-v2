/**
 * DeskcommApi — camada de consumo do DeskcommCRM (subsistema de comunicação).
 *
 * O DeskcommCRM roda localmente (Docker/WSL) e expõe APIs REST em
 * `NEXT_PUBLIC_DESKCOMM_API_URL` (padrão http://localhost:3000).
 *
 * O vinculo entre projetos TokenizAi e conversas Deskcomm e feito via
 * `conversations.metadata.tokenizai_projeto_id`.
 *
 * Toda chamada usa o token de acesso do Supabase (mesmo JWT usado pelo
 * PlatformApi), pois o Deskcomm valida a sessao via RLS no Supabase remoto
 * compartilhado.
 */
import { getAccessToken } from '../lib/supabase';
import type {
  CommunicationChannel,
  CommunicationChannelSession,
  CommunicationConversation,
  CommunicationMessage,
  CommunicationContact,
  CommunicationStats,
} from '../types/platform';

/** URL base do DeskcommCRM. Configuravel via env; padrao localhost:3000. */
const DESKCOMM_BASE_URL =
  import.meta.env.NEXT_PUBLIC_DESKCOMM_API_URL || 'http://localhost:3000';

async function deskcommRequest<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const token = await getAccessToken();
  const res = await fetch(`${DESKCOMM_BASE_URL}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers || {}),
    },
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(
      (body as { error?: string; message?: string }).error ||
        (body as { error?: string; message?: string }).message ||
        `Erro HTTP ${res.status}`,
    );
  }
  return body as T;
}

/** Lista conversas de uma organização, opcionalmente filtradas por projeto TokenizAi. */
export async function listConversations(params?: {
  organizationId?: string;
  projectId?: string;
  status?: string;
  limit?: number;
}): Promise<{ conversations: CommunicationConversation[] }> {
  const qs = new URLSearchParams();
  if (params?.organizationId) qs.set('organization_id', params.organizationId);
  if (params?.projectId) qs.set('metadata->tokenizai_projeto_id', params.projectId);
  if (params?.status) qs.set('status', params.status);
  if (params?.limit) qs.set('limit', String(params.limit));
  const suffix = qs.toString() ? `?${qs.toString()}` : '';
  return deskcommRequest<{ conversations: CommunicationConversation[] }>(
    `/api/v1/conversations${suffix}`,
  );
}

/** Obtem o historico de mensagens de uma conversa. */
export async function listMessages(
  conversationId: string,
  params?: { limit?: number; cursor?: string },
): Promise<{
  messages: CommunicationMessage[];
  cursor: string | null;
  has_more: boolean;
}> {
  const qs = new URLSearchParams();
  if (params?.limit) qs.set('limit', String(params.limit));
  if (params?.cursor) qs.set('cursor', params.cursor);
  const suffix = qs.toString() ? `?${qs.toString()}` : '';
  return deskcommRequest<{
    messages: CommunicationMessage[];
    cursor: string | null;
    has_more: boolean;
  }>(`/api/v1/conversations/${encodeURIComponent(conversationId)}/messages${suffix}`);
}

/** Lista contatos de uma organização. */
export async function listContacts(params?: {
  organizationId?: string;
  limit?: number;
}): Promise<{ contacts: CommunicationContact[] }> {
  const qs = new URLSearchParams();
  if (params?.organizationId) qs.set('organization_id', params.organizationId);
  if (params?.limit) qs.set('limit', String(params.limit));
  const suffix = qs.toString() ? `?${qs.toString()}` : '';
  return deskcommRequest<{ contacts: CommunicationContact[] }>(
    `/api/v1/contacts${suffix}`,
  );
}

/** Lista sessoes de canal (WhatsApp) de uma organização. */
export async function listChannelSessions(params?: {
  organizationId?: string;
}): Promise<{ sessions: CommunicationChannelSession[] }> {
  const qs = new URLSearchParams();
  if (params?.organizationId) qs.set('organization_id', params.organizationId);
  const suffix = qs.toString() ? `?${qs.toString()}` : '';
  return deskcommRequest<{ sessions: CommunicationChannelSession[] }>(
    `/api/v1/channel-sessions${suffix}`,
  );
}

/** Envia uma mensagem por uma conversa. */
export async function sendMessage(payload: {
  conversationId: string;
  type: 'text' | 'image' | 'audio' | 'video' | 'document' | 'contact';
  body?: string;
  mediaUrl?: string;
  mediaMime?: string;
  mediaStoragePath?: string;
  replyToMessageId?: string;
}): Promise<{ message: CommunicationMessage }> {
  return deskcommRequest<{ message: CommunicationMessage }>('/api/v1/messages', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

/** Estatisticas de comunicacao de uma organização. */
export async function getStats(organizationId: string): Promise<CommunicationStats> {
  return deskcommRequest<CommunicationStats>(
    `/api/v1/communication/stats?organization_id=${organizationId}`,
  );
}

/** Verifica se o DeskcommCRM esta acessivel (healthcheck). */
export async function healthCheck(): Promise<{ ok: boolean; url: string }> {
  try {
    await deskcommRequest<{ ok: boolean }>('/api/v1/health');
    return { ok: true, url: DESKCOMM_BASE_URL };
  } catch {
    return { ok: false, url: DESKCOMM_BASE_URL };
  }
}

/** Obtem o QR Code de uma sessao Baileys (retorna dados da imagem em base64 ou texto de pareamento). */
export async function getSessionQr(sessionId: string): Promise<{
  qr?: string | null;
  status: string;
}> {
  return deskcommRequest<{ qr?: string | null; status: string }>(
    `/api/v1/channel-sessions/${encodeURIComponent(sessionId)}/qr/baileys`,
  );
}

export interface DeskcommApi {
  listConversations: typeof listConversations;
  listMessages: typeof listMessages;
  listContacts: typeof listContacts;
  listChannelSessions: typeof listChannelSessions;
  sendMessage: typeof sendMessage;
  getStats: typeof getStats;
  healthCheck: typeof healthCheck;
  getSessionQr: typeof getSessionQr;
}

export const DeskcommApi: DeskcommApi = {
  listConversations,
  listMessages,
  listContacts,
  listChannelSessions,
  sendMessage,
  getStats,
  healthCheck,
  getSessionQr,
};
