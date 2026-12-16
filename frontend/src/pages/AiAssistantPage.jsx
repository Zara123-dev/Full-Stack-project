import React, { useState, useEffect, useRef } from 'react';
import {
  Sparkles,
  Send,
  Trash2,
  Loader2,
  AlertCircle,
  CheckCircle2,
  XCircle,
  Bot,
  User,
} from 'lucide-react';
import { PortalLayout } from '../components/layout/PortalLayout';
import {
  getAiStatus,
  sendAiMessage,
  confirmAiAction,
  clearAiConversation,
} from '../services/aiService';

const SUGGESTED_PROMPTS = [
  'Show me all pending leads.',
  'Find customers with overdue follow-ups.',
  "Show this week's upcoming site visits.",
  'Summarize my pending leads.',
  "Generate this month's sales performance report.",
  'Find customers interested in properties under Rs. 2 Crore.',
];

const formatCleanText = (text) => {
  if (!text) return '';
  return String(text)
    .replace(/^#{1,6}\s*/gm, '')
    .replace(/\*\*(.*?)\*\*/g, '$1')
    .replace(/__(.*?)__/g, '$1')
    .replace(/^\s*\*\s+/gm, '• ')
    .trim();
};

const StructuredBlockView = ({ block }) => {
  if (!block) return null;

  if (block.type === 'cards' && Array.isArray(block.cards)) {
    return (
      <div className="neu-card-sm mt-3 p-4">
        {block.title && (
          <div className="text-xs font-semibold text-crm-muted uppercase tracking-wider mb-3">
            {block.title}
          </div>
        )}
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          {block.cards.map((card, i) => (
            <div
              key={i}
              className="neu-inset p-3"
            >
              <div className="text-xs text-crm-muted">{card.label}</div>
              <div className="text-xl font-semibold text-crm-heading mt-1">
                {card.value}
              </div>
              {card.subtext && (
                <div className="text-xs text-crm-subtle mt-0.5">{card.subtext}</div>
              )}
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (block.type === 'table' && Array.isArray(block.columns) && Array.isArray(block.rows)) {
    return (
      <div className="neu-card-sm mt-3 overflow-hidden">
        {block.title && (
          <div className="px-4 py-2.5 bg-crm-surfaceMuted border-b border-crm-border text-xs font-semibold text-crm-heading">
            {block.title}
          </div>
        )}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-crm-surfaceMuted/60 border-b border-crm-border text-crm-muted uppercase tracking-wider">
                {block.columns.map((col, i) => (
                  <th key={i} className="px-4 py-2.5 font-semibold whitespace-nowrap">
                    {col}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-crm-border text-slate-700">
              {block.rows.map((row, rIdx) => (
                <tr key={rIdx} className="hover:bg-slate-50">
                  {row.map((cell, cIdx) => (
                    <td
                      key={cIdx}
                      className={`px-4 py-2.5 ${cIdx === 0 ? 'font-semibold text-crm-heading' : ''}`}
                    >
                      {cell}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  if (block.type === 'summary' && Array.isArray(block.items)) {
    return (
      <div className="mt-3 bg-white rounded-xl border border-crm-border p-4">
        {block.title && (
          <div className="text-xs font-semibold text-crm-heading mb-3">
            {block.title}
          </div>
        )}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
          {block.items.map((item, i) => (
            <div key={i} className="flex flex-col border-b border-slate-100 pb-1.5">
              <span className="text-crm-muted">{item.label}</span>
              <span className="text-crm-heading font-medium">{item.value}</span>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return null;
};

export const AiAssistantPage = () => {
  const [messages, setMessages] = useState([
    {
      id: 'welcome',
      role: 'assistant',
      text: 'Hello! I am your EverNest Realty CRM AI Assistant. Ask me about pending leads, overdue follow-ups, upcoming site visits, sales reports, or request actions like scheduling a follow-up.',
    },
  ]);
  const [input, setInput] = useState('');
  const [conversationId, setConversationId] = useState(null);
  const [loading, setLoading] = useState(false);
  const [confirmingId, setConfirmingId] = useState(null);
  const [error, setError] = useState('');
  const [aiStatus, setAiStatus] = useState({ checked: false, configured: true, model: '' });
  const endRef = useRef(null);

  useEffect(() => {
    getAiStatus()
      .then((res) => {
        if (res?.success) {
          setAiStatus({ checked: true, configured: res.configured, model: res.model });
        }
      })
      .catch(() => {
        setAiStatus({ checked: true, configured: false, model: '' });
      });
  }, []);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  const handleSend = async (promptText) => {
    const text = (promptText !== undefined ? promptText : input).trim();
    if (!text || loading) return;

    setError('');
    setInput('');

    const userMsg = { id: `u_${Date.now()}`, role: 'user', text };
    setMessages((prev) => [...prev, userMsg]);
    setLoading(true);

    try {
      const res = await sendAiMessage(text, conversationId);
      if (res?.conversationId) setConversationId(res.conversationId);

      const aiMsg = {
        id: `a_${Date.now()}`,
        role: 'assistant',
        text: res?.reply || 'No response received.',
        structuredData: res?.structuredData || [],
        pendingAction: res?.pendingAction || null,
        toolsUsed: res?.toolsUsed || [],
      };
      setMessages((prev) => [...prev, aiMsg]);
    } catch (err) {
      const message =
        err.response?.data?.message ||
        'Unable to connect to the AI Assistant. Please try again.';
      setError(message);
      setMessages((prev) => [
        ...prev,
        {
          id: `e_${Date.now()}`,
          role: 'assistant',
          isError: true,
          text: message,
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleConfirm = async (msgId, actionId, confirmed) => {
    setConfirmingId(actionId);
    setError('');
    try {
      const res = await confirmAiAction(actionId, confirmed);
      setMessages((prev) =>
        prev.map((m) =>
          m.id === msgId
            ? {
                ...m,
                pendingAction: null,
                actionResult: {
                  executed: res?.executed,
                  message: res?.message,
                },
              }
            : m,
        ),
      );
      if (res?.executed) {
        window.dispatchEvent(new Event('leadStageUpdated'));
      }
    } catch (err) {
      const message =
        err.response?.data?.message || 'Failed to process confirmation.';
      setError(message);
    } finally {
      setConfirmingId(null);
    }
  };

  const handleClear = async () => {
    if (conversationId) {
      await clearAiConversation(conversationId).catch(() => {});
    }
    setConversationId(null);
    setError('');
    setMessages([
      {
        id: `welcome_${Date.now()}`,
        role: 'assistant',
        text: 'Conversation cleared. How can I help you with EverNest Realty CRM today?',
      },
    ]);
  };

  return (
    <PortalLayout title="AI Assistant" breadcrumb="CRM AI Agent">
      <div className="flex flex-col gap-6 max-w-5xl mx-auto">
        {aiStatus.checked && !aiStatus.configured && (
          <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 flex items-start gap-3 text-xs text-amber-800">
            <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <span className="font-semibold">Gemini API key is not configured.</span>{' '}
              Add <code className="px-1 py-0.5 bg-amber-100 rounded">GEMINI_API_KEY</code> to{' '}
              <code className="px-1 py-0.5 bg-amber-100 rounded">backend-nestjs/.env</code>{' '}
              and restart the NestJS server to enable live AI responses.
            </div>
          </div>
        )}

        <div className="neu-card flex flex-col h-[calc(100vh-210px)] min-h-[520px] overflow-hidden">
          {/* Header */}
          <div className="px-6 py-4 border-b border-crm-border flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="neu-inset w-9 h-9 text-crm-accent flex items-center justify-center shrink-0" aria-hidden="true">
                <Sparkles className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-sm font-semibold text-crm-heading">
                  EverNest AI CRM Agent
                </h2>
                <p className="text-xs text-crm-muted">
                  Ask questions, generate real-time reports, or confirm CRM updates
                  {aiStatus.model ? ` • ${aiStatus.model}` : ''}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleClear}
              className="neu-btn inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Clear</span>
            </button>
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto p-6 space-y-4 bg-crm-bg">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex gap-3 ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                {msg.role === 'assistant' && (
                  <div className="neu-card-sm w-8 h-8 text-crm-accent flex items-center justify-center shrink-0 mt-0.5" aria-hidden="true">
                    <Bot className="w-4 h-4" />
                  </div>
                )}

                <div
                  className={`max-w-[85%] rounded-neu px-4 py-3 text-sm leading-relaxed ${
                    msg.role === 'user'
                      ? 'bg-crm-accent text-white shadow-neu-accent'
                      : msg.isError
                        ? 'bg-rose-50 border border-rose-200 text-rose-700'
                        : 'neu-card-sm text-crm-heading'
                  }`}
                >
                  <div className="whitespace-pre-wrap">{msg.role === 'assistant' ? formatCleanText(msg.text) : msg.text}</div>

                  {Array.isArray(msg.structuredData) &&
                    msg.structuredData.map((block, idx) => (
                      <StructuredBlockView key={idx} block={block} />
                    ))}

                  {msg.pendingAction && (
                    <div className="mt-3 bg-crm-accentSoft border border-blue-200 rounded-xl p-4 text-xs">
                      <div className="font-semibold text-crm-heading mb-1">
                        {msg.pendingAction.title}
                      </div>
                      <p className="text-slate-600 mb-3">
                        {msg.pendingAction.summary}
                      </p>
                      <div className="bg-white rounded-lg border border-crm-border p-3 space-y-1.5 mb-3">
                        {(msg.pendingAction.details || []).map((d, i) => (
                          <div key={i} className="flex items-start justify-between gap-4">
                            <span className="text-crm-muted shrink-0">{d.label}</span>
                            <span className="text-crm-heading font-medium text-right">
                              {d.value}
                            </span>
                          </div>
                        ))}
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={confirmingId === msg.pendingAction.actionId}
                          onClick={() =>
                            handleConfirm(msg.id, msg.pendingAction.actionId, true)
                          }
                          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-crm-accent hover:bg-crm-accentHover text-white font-semibold rounded-lg transition-colors cursor-pointer disabled:opacity-60"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Confirm</span>
                        </button>
                        <button
                          type="button"
                          disabled={confirmingId === msg.pendingAction.actionId}
                          onClick={() =>
                            handleConfirm(msg.id, msg.pendingAction.actionId, false)
                          }
                          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-white hover:bg-slate-100 text-slate-700 border border-crm-border font-medium rounded-lg transition-colors cursor-pointer disabled:opacity-60"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          <span>Cancel</span>
                        </button>
                      </div>
                    </div>
                  )}

                  {msg.actionResult && (
                    <div
                      className={`mt-3 rounded-lg px-3 py-2 text-xs border flex items-center gap-2 ${
                        msg.actionResult.executed
                          ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                          : 'bg-slate-50 border-crm-border text-slate-600'
                      }`}
                    >
                      {msg.actionResult.executed ? (
                        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                      ) : (
                        <XCircle className="w-3.5 h-3.5 shrink-0" />
                      )}
                      <span>{msg.actionResult.message}</span>
                    </div>
                  )}
                </div>

                {msg.role === 'user' && (
                  <div className="w-8 h-8 rounded-lg bg-slate-200 text-slate-600 flex items-center justify-center shrink-0 mt-0.5">
                    <User className="w-4 h-4" />
                  </div>
                )}
              </div>
            ))}

            {loading && (
              <div className="flex gap-3 items-center text-xs text-crm-muted">
                <div className="w-8 h-8 rounded-lg bg-white border border-crm-border text-crm-accent flex items-center justify-center shrink-0">
                  <Loader2 className="w-4 h-4 animate-spin" />
                </div>
                <span>Analyzing request and querying CRM data...</span>
              </div>
            )}
            <div ref={endRef} />
          </div>

          {/* Suggested Prompts */}
          <div className="px-6 py-3 border-t border-crm-border bg-crm-bg flex flex-wrap gap-2">
            {SUGGESTED_PROMPTS.map((prompt) => (
              <button
                key={prompt}
                type="button"
                disabled={loading}
                onClick={() => handleSend(prompt)}
                className="neu-btn px-3 py-1.5 text-xs font-medium cursor-pointer disabled:opacity-50"
              >
                {prompt}
              </button>
            ))}
          </div>

          {/* Input */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSend();
            }}
            className="p-4 border-t border-crm-border bg-crm-bg flex items-center gap-3"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about leads, follow-ups, site visits, reports, or CRM actions..."
              aria-label="Ask AI Assistant"
              disabled={loading}
              className="neu-inset flex-1 px-4 py-2.5 text-sm text-crm-heading placeholder-crm-subtle focus:outline-none"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              className="neu-btn-primary inline-flex items-center gap-1.5 px-4 py-2.5 disabled:opacity-50 text-sm font-semibold cursor-pointer shrink-0"
            >
              <Send className="w-4 h-4" aria-hidden="true" />
              <span className="hidden sm:inline">Send</span>
            </button>
          </form>
        </div>

        {error && (
          <div className="text-xs text-rose-600 px-1">{error}</div>
        )}
      </div>
    </PortalLayout>
  );
};

