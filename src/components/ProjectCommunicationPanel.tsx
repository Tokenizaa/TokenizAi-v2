/**
 * ProjectCommunicationPanel — painel de comunicacao de um projeto.
 *
 * Exibe conversas, mensagens e sessoes do WhatsApp (via DeskcommCRM)
 * vinculadas ao projeto atraves de `conversations.metadata.tokenizai_projeto_id`.
 *
 * Nao altera o fluxo existente do ProjectsView: e um painel independente
 * que pode ser renderizado dentro do SlideDrawer do projeto selecionado.
 */
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  ChevronRight,
  Phone,
  RefreshCw,
  Smartphone,
  X,
} from 'lucide-react';
import {
  CommunicationChannelSession,
  CommunicationConversation,
  CommunicationMessage,
} from '@/types/platform';
import { DeskcommApi } from '@/services/deskcomm';
import { formatDateTimeBR } from '@/services/api';

function statusTone(status: CommunicationChannelSession['status']) {
  switch (status) {
    case 'WORKING':
      return { label: 'Conectado', tone: 'nominal' as const };
    case 'SCAN_QR_CODE':
      return { label: 'Aguardando QR', tone: 'attention' as const };
    case 'STOPPED':
      return { label: 'Parado', tone: 'attention' as const };
    case 'FAILED':
      return { label: 'Falha', tone: 'critical' as const };
    default:
      return { label: 'Conectando...', tone: 'neutral' as const };
  }
}

function directionBadge(direction: 'inbound' | 'outbound') {
  return direction === 'inbound'
    ? { label: 'Recebido', tone: 'nominal' as const, icon: 'arrow' }
    : { label: 'Enviado', tone: 'neutral' as const, icon: 'send' };
}

function typeIcon(type: string) {
  switch (type) {
    case 'text': return 'T';
    case 'image': return 'I';
    case 'audio': return '♪';
    case 'video': return '▶';
    case 'document': return '📄';
    case 'contact': return '👤';
    case 'reaction': return '❤';
    default: return '•';
  }
}

interface ProjectCommunicationPanelProps {
  projectId: string;
  projectName: string;
  organizationId: string;
  onClose?: () => void;
}

export function ProjectCommunicationPanel({
  projectId,
  projectName,
  organizationId,
  onClose,
}: ProjectCommunicationPanelProps) {
  const [conversations, setConversations] = useState<CommunicationConversation[]>([]);
  const [selectedConversation, setSelectedConversation] =
    useState<CommunicationConversation | null>(null);
  const [messages, setMessages] = useState<CommunicationMessage[]>([]);
  const [sessions, setSessions] = useState<CommunicationChannelSession[]>([]);
  const [sending, setSending] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [newMessage, setNewMessage] = useState('');
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        setLoading(true);
        const [convRes, sessRes] = await Promise.all([
          DeskcommApi.listConversations({
            organizationId,
            projectId,
            limit: 50,
          }),
          DeskcommApi.listChannelSessions({ organizationId }),
        ]);
        if (!cancelled) {
          setConversations(convRes.conversations);
          setSessions(sessRes.sessions);
          // Seleciona a primeira conversa aberta ou a mais recente
          const firstOpen =
            convRes.conversations.find((c) => c.status === 'open') ||
            convRes.conversations[0] ||
            null;
          if (firstOpen) {
            setSelectedConversation(firstOpen);
            const msgRes = await DeskcommApi.listMessages(firstOpen.id, {
              limit: 50,
            });
            if (!cancelled) {
              setMessages(msgRes.messages);
              setTimeout(scrollToBottom, 100);
            }
          }
          setLoading(false);
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : 'Erro ao carregar comunicacao. Verifique se o DeskcommCRM esta rodando.',
          );
          setLoading(false);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [organizationId, projectId]);

  const selectConversation = useCallback(
    async (conv: CommunicationConversation) => {
      setSelectedConversation(conv);
      setMessages([]);
      setError(null);
      try {
        const res = await DeskcommApi.listMessages(conv.id, { limit: 50 });
        setMessages(res.messages);
        setTimeout(scrollToBottom, 100);
      } catch (err) {
        setError(
          err instanceof Error ? err.message : 'Erro ao carregar mensagens.',
        );
      }
    },
    [],
  );

  const sendMessage = useCallback(async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedConversation || !newMessage.trim() || sending) return;
    setSending(true);
    setError(null);
    try {
      const res = await DeskcommApi.sendMessage({
        conversationId: selectedConversation.id,
        type: 'text',
        body: newMessage.trim(),
      });
      setMessages((prev) => [...prev, res.message]);
      setNewMessage('');
      setTimeout(scrollToBottom, 100);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Erro ao enviar mensagem.',
      );
    } finally {
      setSending(false);
    }
  }, [newMessage, selectedConversation, sending]);

  const refreshSessions = useCallback(async () => {
    try {
      const res = await DeskcommApi.listChannelSessions({ organizationId });
      setSessions(res.sessions);
    } catch {
      // Falha silenciosa: sessoes sao informativas
    }
  }, [organizationId]);

  const health = DeskcommApi.healthCheck();

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center h-full p-8 text-ink-muted">
        <RefreshCw className="w-8 h-8 animate-spin mb-2" />
        <p className="text-xs">Carregando comunicacao...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center h-full p-8 rounded-xl border border-dashed border-line bg-surface-subtle/40">
        <AlertCircle className="w-8 h-8 text-red-500 mb-2" />
        <p className="text-xs text-ink-subtle text-center max-w-xs">{error}</p>
        <button
          type="button"
          onClick={() => {
            setError(null);
            window.location.reload();
          }}
          className="mt-3 text-xs font-semibold text-accent hover:underline cursor-pointer"
        >
          Tentar novamente
        </button>
      </div>
    );
  }

  const activeSession = sessions.find((s) => s.status === 'WORKING');
  const sessionStatus = sessions.length > 0 ? sessions[0] : null;

  return (
    <div className="flex flex-col h-full gap-4">
      {/* Header do projeto + status do WhatsApp */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-line pb-3">
        <div className="flex items-center gap-2">
          <Smartphone className="w-4 h-4 text-accent" />
          <span className="font-semibold text-ink">Comunicacao</span>
          <span className="text-xs font-mono text-ink-subtle">
            {projectName}
          </span>
        </div>
        <div className="flex items-center gap-2">
          {sessionStatus ? (
            <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg border border-line-strong bg-surface-subtle/60">
              <div
                className={`w-2 h-2 rounded-full ${
                  sessionStatus.status === 'WORKING'
                    ? 'bg-emerald-500'
                    : sessionStatus.status === 'SCAN_QR_CODE'
                    ? 'bg-amber-500'
                    : 'bg-red-500'
                }`}
              />
              <StatusText
                label={statusTone(sessionStatus.status).label}
                tone={statusTone(sessionStatus.status).tone}
              />
            </div>
          ) : (
            <span className="text-xs text-ink-muted">Nenhuma sessao WhatsApp</span>
          )}
        </div>
      </div>

      {/* Estatisticas resumidas */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <StatCard
          label="Conversas"
          value={conversations.length}
          subtitle={conversations.filter((c) => c.status === 'open').length + ' abertas'}
        />
        <StatCard
          label="Mensagens (na tela)"
          value={messages.length}
          subtitle={messages.filter((m) => m.direction === 'inbound').length + ' recebidas'}
        />
        <StatCard
          label="Sessoes"
          value={sessions.length}
          subtitle={
            sessions.filter((s) => s.status === 'WORKING').length +
            ' ativa(s)'
          }
        />
      </div>

      <div className="flex-1 flex flex-col gap-3 min-h-0">
        {/* Lista de conversas (esquerda) + mensagens (direita) em desktop */}
        <div className="hidden lg:flex flex-1 gap-3 min-h-0">
          {/* Conversas */}
          <div className="flex-1 flex flex-col min-w-0 border border-line rounded-xl bg-surface">
            <div className="px-4 py-3 border-b border-line bg-surface-subtle/50">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-ink-muted">Conversas do projeto</span>
                <button
                  type="button"
                  onClick={() => {
                    setLoading(true);
                    DeskcommApi.listConversations({
                      organizationId,
                      projectId,
                      limit: 50,
                    }).then((res) => {
                      setConversations(res.conversations);
                      setLoading(false);
                    });
                  }}
                  className="text-xs text-accent hover:underline cursor-pointer"
                >
                  Atualizar
                </button>
              </div>
            </div>
            <div className="flex-1 overflow-y-auto space-y-0">
              {conversations.length === 0 ? (
                <div className="p-6 text-center text-xs text-ink-subtle">
                  Nenhuma conversa vinculada a este projeto ainda.
                </div>
              ) : (
                conversations.map((conv) => (
                  <button
                    key={conv.id}
                    type="button"
                    onClick={() => selectConversation(conv)}
                    className={`w-full flex items-center gap-3 px-4 py-3 text-left border-b border-line/50 hover:bg-surface-subtle/40 transition-colors cursor-pointer ${
                      selectedConversation?.id === conv.id
                        ? 'bg-accent-soft/40 border-accent/50'
                        : ''
                    }`}
                  >
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-medium text-ink truncate">
                          {conv.contactName || 'Contato'}
                        </span>
                        <StatusText
                          label={
                            conv.status === 'open'
                              ? 'Aberto'
                              : conv.status === 'pending'
                              ? 'Pendente'
                              : conv.status
                          }
                          tone="neutral"
                        />
                      </div>
                      <div className="mt-1">
                        <span className="text-xs text-ink-subtle truncate">
                          {conv.lastMessagePreview || 'Sem mensagens ainda'}
                        </span>
                      </div>
                      <div className="mt-0.5 flex items-center gap-1 text-[10px] text-ink-muted">
                        {conv.lastMessageAt ? (
                          <span>{formatDateTimeBR(conv.lastMessageAt)}</span>
                        ) : null}
                        {conv.unreadCountForAssignee > 0 && (
                          <span className="bg-accent text-accent-ink px-1.5 rounded text-[9px] font-bold">
                            {conv.unreadCountForAssignee}
                          </span>
                        )}
                      </div>
                    </div>
                    <Phone className="w-3.5 h-3.5 text-ink-subtle shrink-0" />
                  </button>
                ))
              )}
            </div>
          </div>

          {/* Mensagens */}
          <div className="flex-1 flex flex-col min-w-0 border border-line rounded-xl bg-surface">
            {!selectedConversation ? (
              <div className="flex-1 flex flex-col items-center justify-center p-8 text-ink-muted">
                <Smartphone className="w-10 h-10 opacity-30 mb-3" />
                <p className="text-xs">Selecione uma conversa para ver o historico</p>
              </div>
            ) : (
              <div className="flex flex-col h-full">
                <div className="px-4 py-3 border-b border-line bg-surface-subtle/50">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-medium text-ink truncate">
                          {selectedConversation.contactName || 'Conversa'}
                        </span>
                        <span className="text-[10px] font-mono text-ink-subtle">
                          {selectedConversation.channel}
                        </span>
                      </div>
                      <div className="text-xs text-ink-subtle">
                        {selectedConversation.contactPhone || ''}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedConversation(null)}
                      className="p-1.5 text-ink-muted hover:text-ink hover:bg-surface-subtle rounded cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
                <div className="flex-1 overflow-y-auto p-4 space-y-3 scroll-smooth">
                  {messages.length === 0 ? (
                    <div className="text-center text-xs text-ink-subtle">
                      Nenhuma mensagem ainda.
                    </div>
                  ) : (
                    messages.map((msg) => {
                      const isOutbound = msg.direction === 'outbound';
                      return (
                        <div
                          key={msg.id}
                          className={`flex ${
                            isOutbound ? 'justify-end' : 'justify-start'
                          }`}
                        >
                          <div
                            className={`max-w-[80%] rounded-xl p-3 text-sm whitespace-pre-wrap break-words shadow-sm ${
                              isOutbound
                                ? 'bg-accent text-accent-ink text-right'
                                : 'bg-surface text-ink'
                            }`}
                          >
                            {msg.body || '[mídia]'}
                            <div className={`text-[10px] mt-1 ${
                              isOutbound ? 'text-right' : 'text-left'
                            } ${isOutbound ? 'text-accent-ink/70' : 'text-ink-subtle/70'}`}>
                              {formatDateTimeBR(msg.sentAt)}
                              {msg.status === 'read' && (
                                <span className="ml-1">✓✓</span>
                              )}
                              {msg.status === 'delivered' && (
                                <span className="ml-1">✓</span>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })
                  )}
                  <div ref={messagesEndRef} />
                </div>
                <div className="px-4 py-3 border-t border-line bg-surface">
                  <form onSubmit={sendMessage} className="flex gap-2">
                    <input
                      type="text"
                      value={newMessage}
                      onChange={(e) => setNewMessage(e.target.value)}
                      placeholder="Escrever mensagem..."
                      className="flex-1 px-3 py-2 rounded-lg border border-line-strong bg-canvas text-sm text-ink placeholder:text-ink-subtle"
                      disabled={!selectedConversation || sending}
                    />
                    <button
                      type="submit"
                      disabled={!selectedConversation || sending || !newMessage.trim()}
                      className="nc-primary-btn px-4 py-2 rounded-lg text-xs font-semibold disabled:opacity-50 cursor-pointer"
                    >
                      {sending ? 'Enviando...' : 'Enviar'}
                    </button>
                  </form>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Mobile: conversas e mensagens em abas separadas */}
        <div className="lg:hidden flex flex-col min-h-0">
          {!selectedConversation ? (
            <div className="flex-1 flex flex-col min-w-0 border border-line rounded-xl bg-surface">
              <div className="px-4 py-3 border-b border-line bg-surface-subtle/50">
                <span className="text-xs font-semibold text-ink-muted">Conversas</span>
              </div>
              <div className="flex-1 overflow-y-auto space-y-0">
                {conversations.map((conv) => (
                  <button
                    key={conv.id}
                    type="button"
                    onClick={() => selectConversation(conv)}
                    className="w-full flex items-center gap-3 px-4 py-3 text-left border-b border-line/50 hover:bg-surface-subtle/40 transition-colors cursor-pointer"
                  >
                    <div className="flex-1 min-w-0">
                      <span className="text-sm font-medium text-ink truncate">
                        {conv.contactName || 'Contato'}
                      </span>
                      <div className="mt-0.5">
                        <span className="text-xs text-ink-subtle truncate">
                          {conv.lastMessagePreview || 'Sem mensagens'}
                        </span>
                      </div>
                    </div>
                    <ChevronRight className="w-3.5 h-3.5 text-ink-subtle shrink-0" />
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="flex flex-col h-full border border-line rounded-xl bg-surface">
              <div className="px-4 py-3 border-b border-line bg-surface-subtle/50 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <ArrowLeft className="w-3.5 h-3.5 text-ink-subtle cursor-pointer" onClick={() => setSelectedConversation(null)} />
                  <span className="text-sm font-medium text-ink truncate">
                    {selectedConversation.contactName || 'Conversa'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedConversation(null)}
                  className="p-1 text-ink-muted hover:text-ink"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="flex-1 overflow-y-auto p-4 space-y-3 scroll-smooth">
                {messages.map((msg) => {
                  const isOutbound = msg.direction === 'outbound';
                  return (
                    <div
                      key={msg.id}
                      className={`flex ${
                        isOutbound ? 'justify-end' : 'justify-start'
                      }`}
                    >
                      <div
                        className={`max-w-[80%] rounded-xl p-3 text-sm whitespace-pre-wrap break-words shadow-sm ${
                          isOutbound
                            ? 'bg-accent text-accent-ink text-right'
                            : 'bg-surface text-ink'
                        }`}
                      >
                        {msg.body || '[mídia]'}
                        <div className={`text-[10px] mt-1 ${
                          isOutbound ? 'text-right' : 'text-left'
                        } ${isOutbound ? 'text-accent-ink/70' : 'text-ink-subtle/70'}`}>
                          {formatDateTimeBR(msg.sentAt)}
                        </div>
                      </div>
                    </div>
                  );
                })}
                <div ref={messagesEndRef} />
              </div>
              <div className="px-4 py-3 border-t border-line bg-surface">
                <form onSubmit={sendMessage} className="flex gap-2">
                  <input
                    type="text"
                    value={newMessage}
                    onChange={(e) => setNewMessage(e.target.value)}
                    placeholder="Escrever mensagem..."
                    className="flex-1 px-3 py-2 rounded-lg border border-line-strong bg-canvas text-sm text-ink placeholder:text-ink-subtle"
                    disabled={!selectedConversation || sending}
                  />
                  <button
                    type="submit"
                    disabled={!selectedConversation || sending || !newMessage.trim()}
                    className="nc-primary-btn px-4 py-2 rounded-lg text-xs font-semibold disabled:opacity-50 cursor-pointer"
                  >
                    {sending ? 'Enviando...' : 'Enviar'}
                  </button>
                </form>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function StatCard({
  label,
  value,
  subtitle,
}: {
  label: string;
  value: number | string;
  subtitle: string;
}) {
  return (
    <div className="px-3 py-2.5 rounded-xl bg-surface-subtle/50 border border-line-strong">
      <div className="text-[10px] font-semibold text-ink-subtle uppercase tracking-wider">
        {label}
      </div>
      <div className="text-sm font-mono font-bold text-ink">{value}</div>
      <div className="text-[10px] text-ink-subtle">{subtitle}</div>
    </div>
  );
}
