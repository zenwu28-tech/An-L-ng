import React, { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  KeyRound,
  Lock,
  RefreshCw,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import {
  AuthStatusPayload,
  createSatellitePairingCode,
  ensureStudioToken,
  getAuthStatus,
  pairSatelliteWithCode,
  revokeSatelliteSession,
} from '../utils/apiClient';

interface SecurityPairingModalProps {
  onClose: () => void;
}

export const SecurityPairingModal: React.FC<SecurityPairingModalProps> = ({
  onClose,
}) => {
  const [status, setStatus] = useState<AuthStatusPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [pairingCode, setPairingCode] = useState<string | null>(null);
  const [pairingExpiresAt, setPairingExpiresAt] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedToken, setCopiedToken] = useState(false);
  const [testClientName, setTestClientName] = useState('App Map Editor (Satellite)');
  const [pairedTokenPreview, setPairedTokenPreview] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const refreshStatus = async () => {
    setLoading(true);
    setErrorMsg(null);
    await ensureStudioToken();
    const res = await getAuthStatus();
    setStatus(res);
    setLoading(false);
  };

  useEffect(() => {
    void refreshStatus();
  }, []);

  const handleGenerateCode = async () => {
    setErrorMsg(null);
    setPairedTokenPreview(null);
    const res = await createSatellitePairingCode();
    if (!res.ok || !res.pairingCode) {
      setErrorMsg(res.error || 'Could not generate pairing code.');
      return;
    }
    setPairingCode(res.pairingCode);
    setPairingExpiresAt(res.expiresAt || null);
    await refreshStatus();
  };

  const handleExchangeCode = async () => {
    if (!pairingCode) return;
    setErrorMsg(null);
    const res = await pairSatelliteWithCode(pairingCode, testClientName || 'Satellite App');
    if (!res.ok || !res.token) {
      setErrorMsg(res.error || 'Pairing code exchange failed.');
      return;
    }
    setPairedTokenPreview(res.token);
    setPairingCode(null);
    setPairingExpiresAt(null);
    await refreshStatus();
  };

  const handleRevoke = async (sessionId?: string) => {
    setErrorMsg(null);
    await revokeSatelliteSession(sessionId);
    await refreshStatus();
  };

  const copyText = async (text: string, which: 'code' | 'token') => {
    try {
      await navigator.clipboard.writeText(text);
      if (which === 'code') {
        setCopiedCode(true);
        window.setTimeout(() => setCopiedCode(false), 1800);
      } else {
        setCopiedToken(true);
        window.setTimeout(() => setCopiedToken(false), 1800);
      }
    } catch {
      // Clipboard unavailable
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
      <div className="flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-lg border border-slate-700 bg-[#131B2E] text-xs text-slate-100 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 bg-[#0B1120] px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="h-4 w-4 text-emerald-400" />
            <div>
              <h2 className="text-sm font-semibold text-slate-100">
                API Security &amp; Satellite App Pairing
              </h2>
              <p className="text-[11px] text-slate-400">
                Loopback-bound Express API with Bearer Token Auth &amp; Single-Use Satellite Pairing
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void refreshStatus()}
              className="flex items-center gap-1 rounded border border-slate-700 bg-slate-800 px-2.5 py-1 text-[11px] text-slate-200 hover:bg-slate-700"
            >
              <RefreshCw className={`h-3 w-3 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          {/* Server Posture Summary */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded border border-slate-800 bg-[#0F172A] p-3">
              <div className="text-[10px] uppercase tracking-wider text-slate-400">
                Bind Address
              </div>
              <div className="mt-1 font-mono text-sm font-semibold text-emerald-400">
                {status?.bindHost || '127.0.0.1'}:{status?.port ?? 3000}
              </div>
              <div className="mt-0.5 text-[10px] text-slate-500">
                Default loopback only (override via HOST)
              </div>
            </div>
            <div className="rounded border border-slate-800 bg-[#0F172A] p-3">
              <div className="text-[10px] uppercase tracking-wider text-slate-400">
                Authentication
              </div>
              <div className="mt-1 flex items-center gap-1.5 font-mono text-sm font-semibold text-sky-400">
                <Lock className="h-3.5 w-3.5" />
                Bearer Token
              </div>
              <div className="mt-0.5 text-[10px] text-slate-500">
                Held in JS memory only; CORS is strict allowlist
              </div>
            </div>
            <div className="rounded border border-slate-800 bg-[#0F172A] p-3">
              <div className="text-[10px] uppercase tracking-wider text-slate-400">
                Studio Session
              </div>
              <div className="mt-1 truncate font-mono text-xs font-semibold text-slate-200">
                {status?.currentSession?.sessionId || 'Active'}
              </div>
              <div className="mt-0.5 text-[10px] text-slate-500">
                {status?.corsMode || 'strict-allowlist'}
              </div>
            </div>
          </div>

          {/* Satellite Pairing Generator */}
          <div className="space-y-3 rounded-lg border border-slate-800 bg-[#0F172A] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="flex items-center gap-1.5 font-semibold text-slate-100">
                  <KeyRound className="h-3.5 w-3.5 text-amber-400" />
                  Pair Companion Satellite App (App Map / App VFX)
                </h3>
                <p className="text-[11px] text-slate-400">
                  Generate a 5-minute single-use code and exchange it at{' '}
                  <span className="font-mono text-slate-300">POST /api/auth/pair</span> for a Bearer token.
                </p>
              </div>
              <button
                type="button"
                onClick={() => void handleGenerateCode()}
                className="rounded bg-amber-600 px-3 py-1.5 font-semibold text-white hover:bg-amber-500 whitespace-nowrap"
              >
                Generate Pairing Code
              </button>
            </div>

            {pairingCode && (
              <div className="space-y-2 rounded border border-amber-500/40 bg-amber-950/20 p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-[10px] uppercase text-amber-300">
                      Single-Use Pairing Code
                    </div>
                    <div className="font-mono text-lg font-bold tracking-widest text-amber-200">
                      {pairingCode}
                    </div>
                    {pairingExpiresAt && (
                      <div className="text-[10px] text-slate-400">
                        Expires: {new Date(pairingExpiresAt).toLocaleTimeString()}
                      </div>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => void copyText(pairingCode, 'code')}
                    className="flex items-center gap-1 rounded border border-amber-500/40 bg-slate-900 px-2.5 py-1 text-[11px] text-amber-200 hover:bg-slate-800"
                  >
                    {copiedCode ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
                    {copiedCode ? 'Copied' : 'Copy Code'}
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2 border-t border-amber-500/20 pt-2">
                  <input
                    type="text"
                    value={testClientName}
                    onChange={(e) => setTestClientName(e.target.value)}
                    placeholder="Satellite client name"
                    className="flex-1 rounded border border-slate-700 bg-[#0B1120] px-2.5 py-1 font-mono text-[11px] text-slate-100"
                  />
                  <button
                    type="button"
                    onClick={() => void handleExchangeCode()}
                    className="rounded bg-emerald-600 px-3 py-1 text-[11px] font-medium text-white hover:bg-emerald-500"
                  >
                    Issue Token Now
                  </button>
                </div>
              </div>
            )}

            {pairedTokenPreview && (
              <div className="space-y-1.5 rounded border border-emerald-500/40 bg-emerald-950/25 p-3">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-emerald-300">
                    Satellite Bearer Token Issued (Copy to companion app env/header)
                  </span>
                  <button
                    type="button"
                    onClick={() => void copyText(pairedTokenPreview, 'token')}
                    className="flex items-center gap-1 rounded border border-emerald-500/40 bg-slate-900 px-2 py-0.5 text-[10px] text-emerald-200 hover:bg-slate-800"
                  >
                    {copiedToken ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                    {copiedToken ? 'Copied' : 'Copy Token'}
                  </button>
                </div>
                <pre className="overflow-x-auto rounded bg-[#080D1A] p-2 font-mono text-[10px] text-emerald-200">
                  {pairedTokenPreview}
                </pre>
              </div>
            )}

            {errorMsg && (
              <div className="rounded border border-red-500/40 bg-red-950/30 px-3 py-2 text-red-200">
                {errorMsg}
              </div>
            )}
          </div>

          {/* Active Paired Satellites */}
          <div className="space-y-2 rounded-lg border border-slate-800 bg-[#0F172A] p-4">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-slate-200">
                Active Paired Satellites ({status?.pairedSessions.length ?? 0})
              </span>
              {(status?.pairedSessions.length ?? 0) > 0 && (
                <button
                  type="button"
                  onClick={() => void handleRevoke()}
                  className="rounded border border-red-500/40 bg-red-500/10 px-2.5 py-1 text-[11px] text-red-300 hover:bg-red-500/20"
                >
                  Revoke All Satellites
                </button>
              )}
            </div>

            {!status || status.pairedSessions.length === 0 ? (
              <div className="rounded border border-slate-800 bg-[#0B1120] p-3 text-center text-slate-400">
                No satellite apps paired yet. Generate a single-use pairing code above to connect an external tool.
              </div>
            ) : (
              <div className="divide-y divide-slate-800 rounded border border-slate-800 bg-[#0B1120]">
                {status.pairedSessions.map((sess) => (
                  <div
                    key={sess.sessionId}
                    className="flex items-center justify-between gap-2 px-3 py-2"
                  >
                    <div className="min-w-0">
                      <div className="truncate font-medium text-slate-100">
                        {sess.clientName}
                      </div>
                      <div className="font-mono text-[10px] text-slate-400">
                        {sess.sessionId} · Expires {new Date(sess.expiresAt).toLocaleDateString()}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleRevoke(sess.sessionId)}
                      className="flex items-center gap-1 rounded border border-red-500/40 px-2 py-1 text-[10px] text-red-300 hover:bg-red-500/15"
                    >
                      <Trash2 className="h-3 w-3" />
                      Revoke
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end border-t border-slate-800 bg-[#0B1120] px-5 py-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded bg-blue-600 px-4 py-1.5 font-medium text-white hover:bg-blue-500"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
