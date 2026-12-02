import React, { useState, useEffect, useCallback, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useLiveQuery } from '@neon/realtime-react';
import {
  Radio,
  X,
  Send,
  ShieldCheck,
  Database,
  Sparkles,
  CheckCircle2,
  AlertCircle,
  MapPin,
  RefreshCw
} from 'lucide-react';
import {
  neonConfig,
  fetchLiveCorridorSealed,
  postLiveCorridorCheckin,
  fetchNeonHealth,
  fetchNeonAiModels,
} from '../lib/neonClient';

const STATUS_BADGE = {
  OPEN: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  MODERATE: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  CROWDED: 'bg-orange-500/15 text-orange-300 border-orange-500/30',
  ALERT: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
};

function LiveCorridorStream({
  sealedQuery,
  initialRows,
  refreshQuery,
  onSnapshot,
  onRegisterUtils,
}) {
  const { data, status, error, utils } = useLiveQuery(sealedQuery, {
    initialData: initialRows,
    refreshQuery,
  });

  useEffect(() => {
    onSnapshot({ rows: data || initialRows || [], status, error });
  }, [data, initialRows, status, error, onSnapshot]);

  useEffect(() => {
    onRegisterUtils(utils);
  }, [utils, onRegisterUtils]);

  return null;
}

export default function CorridorLivePulseStrip({ isOpen, onClose, onUpdateLiveStatus }) {
  const [stateFilter, setStateFilter] = useState('All');
  const [sealedBundle, setSealedBundle] = useState(null);
  const [snapshot, setSnapshot] = useState({ rows: [], status: 'connecting', error: null });
  const [health, setHealth] = useState(null);
  const [aiCatalog, setAiCatalog] = useState(null);
  const [loadError, setLoadError] = useState(null);

  const [placeName, setPlaceName] = useState('Charminar');
  const [district, setDistrict] = useState('Hyderabad');
  const [state, setState] = useState('Telangana');
  const [status, setStatus] = useState('OPEN');
  const [visitorNote, setVisitorNote] = useState('');
  const [posting, setPosting] = useState(false);
  const [postReceipt, setPostReceipt] = useState(null);
  const utilsRef = useRef(null);

  const loadLiveBundle = useCallback(async () => {
    if (!neonConfig.functionApiUrl) return;
    try {
      const bundle = await fetchLiveCorridorSealed(stateFilter);
      setLoadError(null);
      setSealedBundle(bundle);
      setSnapshot((prev) => ({
        ...prev,
        rows: prev.rows.length > 0 ? prev.rows : bundle.initialRows,
      }));
    } catch (err) {
      setLoadError(err?.message || 'Unable to connect to Neon Realtime feed');
    }
  }, [stateFilter]);

  const refreshOnlyQuery = useCallback(async () => {
    const bundle = await fetchLiveCorridorSealed(stateFilter);
    return bundle.sealed;
  }, [stateFilter]);

  useEffect(() => {
    if (!neonConfig.functionApiUrl) return undefined;
    let active = true;
    fetchLiveCorridorSealed(stateFilter)
      .then((bundle) => {
        if (!active) return;
        setLoadError(null);
        setSealedBundle(bundle);
        setSnapshot((prev) => ({
          ...prev,
          rows: prev.rows.length > 0 ? prev.rows : bundle.initialRows,
        }));
      })
      .catch((err) => {
        if (!active) return;
        setLoadError(err?.message || 'Unable to connect to Neon Realtime feed');
      });
    return () => {
      active = false;
    };
  }, [stateFilter]);

  useEffect(() => {
    if (!isOpen || !neonConfig.functionApiUrl) return;
    fetchNeonHealth().then(setHealth).catch(() => {});
    fetchNeonAiModels().then(setAiCatalog).catch(() => {});
  }, [isOpen]);

  const handleSnapshot = useCallback(
    (nextSnap) => {
      setSnapshot(nextSnap);
      if (onUpdateLiveStatus) {
        onUpdateLiveStatus({
          status: nextSnap.status,
          count: nextSnap.rows?.length || 0,
        });
      }
    },
    [onUpdateLiveStatus],
  );

  const registerUtils = useCallback((utils) => {
    utilsRef.current = utils;
  }, []);

  const handleSubmitCheckin = async (e) => {
    e.preventDefault();
    if (!visitorNote.trim()) return;
    setPosting(true);
    setPostReceipt(null);
    setLoadError(null);
    try {
      const res = await postLiveCorridorCheckin({
        placeName,
        district,
        state,
        status,
        visitorNote,
      });
      if (res.txid && utilsRef.current?.awaitTxId) {
        await utilsRef.current.awaitTxId(res.txid, 10000);
      }
      setVisitorNote('');
      setPostReceipt({
        txid: res.txid,
        verifiedAuth: Boolean(res.row?.verified_auth),
      });
    } catch (err) {
      setLoadError(err?.message || 'Could not post corridor update');
    } finally {
      setPosting(false);
    }
  };

  return (
    <>
      {sealedBundle?.sealed && (
        <LiveCorridorStream
          key={`${stateFilter}:${sealedBundle.sealed.queryFingerprint}`}
          sealedQuery={sealedBundle.sealed}
          initialRows={sealedBundle.initialRows}
          refreshQuery={refreshOnlyQuery}
          onSnapshot={handleSnapshot}
          onRegisterUtils={registerUtils}
        />
      )}

      <AnimatePresence>
        {isOpen && (
          <div className="fixed inset-0 z-[110] flex items-center justify-end bg-black/70 backdrop-blur-sm">
            <motion.aside
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', stiffness: 320, damping: 32 }}
              className="w-full max-w-md h-full bg-[#090D16] border-l border-white/10 shadow-2xl flex flex-col overflow-hidden"
            >
              {/* Header */}
              <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between bg-white/[0.02]">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center">
                    <Radio className="w-4 h-4 text-emerald-400" />
                  </div>
                  <div>
                    <h2 className="text-sm font-bold text-white font-display tracking-wide">
                      Live Corridor Updates
                    </h2>
                    <p className="text-[11px] text-slate-400 font-sans-clean">
                      Real-time gate & crowd pulse synced via Neon Postgres
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  className="w-8 h-8 rounded-lg bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white flex items-center justify-center cursor-pointer"
                  aria-label="Close live updates"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-5 flex flex-col gap-4">
                {/* Connection + Cloud Services Status */}
                <div className="p-3 rounded-xl bg-white/[0.03] border border-white/10 flex flex-col gap-2 text-xs font-sans-clean">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-300 font-semibold flex items-center gap-1.5">
                      <span
                        className={`w-2 h-2 rounded-full ${
                          snapshot.status === 'live'
                            ? 'bg-emerald-400'
                            : snapshot.status === 'error'
                              ? 'bg-rose-400'
                              : 'bg-amber-400'
                        }`}
                      />
                      Realtime stream: <span className="font-mono text-white">{snapshot.status}</span>
                    </span>
                    <button
                      type="button"
                      onClick={loadLiveBundle}
                      className="text-[11px] text-amber-400 hover:text-amber-300 flex items-center gap-1 cursor-pointer"
                    >
                      <RefreshCw className="w-3 h-3" />
                      <span>Refresh</span>
                    </button>
                  </div>

                  {health && (
                    <div className="grid grid-cols-2 gap-1.5 pt-1 text-[11px] text-slate-400">
                      <div className="flex items-center gap-1.5">
                        <Database className="w-3 h-3 text-emerald-400" />
                        <span>Postgres: {health.postgres?.placesCount || 0} places</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <ShieldCheck className="w-3 h-3 text-emerald-400" />
                        <span>Auth JWKS: {health.auth?.configured ? 'Ready' : 'Off'}</span>
                      </div>
                      <div className="flex items-center gap-1.5 col-span-2">
                        <Sparkles className="w-3 h-3 text-amber-400" />
                        <span>
                          AI Gateway:{' '}
                          {aiCatalog
                            ? aiCatalog.enabledCount > 0
                              ? `${aiCatalog.enabledCount} models enabled`
                              : `${aiCatalog.total || 0} listed (${aiCatalog.unavailableReasons?.join(', ') || 'credits needed'})`
                            : 'Checking...'}
                        </span>
                      </div>
                    </div>
                  )}
                </div>

                {/* State filter */}
                <div className="flex items-center gap-1.5 text-xs font-sans-clean">
                  {['All', 'Andhra Pradesh', 'Telangana'].map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setStateFilter(st)}
                      className={`px-3 py-1 rounded-full border transition-colors cursor-pointer ${
                        stateFilter === st
                          ? 'bg-amber-400/20 border-amber-400/40 text-amber-300 font-semibold'
                          : 'bg-white/[0.03] border-white/10 text-slate-400 hover:text-white'
                      }`}
                    >
                      {st}
                    </button>
                  ))}
                </div>

                {/* Alerts */}
                {(loadError || snapshot.error) && (
                  <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-xs text-rose-300 flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{loadError || snapshot.error?.message || 'Realtime connection issue'}</span>
                  </div>
                )}

                {postReceipt && (
                  <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-xs text-emerald-300 flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>
                      Confirmed in Postgres txid <span className="font-mono">{postReceipt.txid}</span>
                      {postReceipt.verifiedAuth ? ' (Neon Auth verified)' : ''}
                    </span>
                  </div>
                )}

                {/* Post new check-in form */}
                <form
                  onSubmit={handleSubmitCheckin}
                  className="p-3.5 rounded-xl bg-white/[0.03] border border-white/10 flex flex-col gap-2.5 text-xs font-sans-clean"
                >
                  <span className="font-semibold text-white">Post a live checkpoint note</span>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      required
                      value={placeName}
                      onChange={(e) => setPlaceName(e.target.value)}
                      placeholder="Place name"
                      className="px-2.5 py-1.5 rounded-lg bg-white/5 border border-white/10 text-white placeholder-slate-500 focus:outline-none focus:border-amber-400"
                    />
                    <input
                      type="text"
                      required
                      value={district}
                      onChange={(e) => setDistrict(e.target.value)}
                      placeholder="District"
                      className="px-2.5 py-1.5 rounded-lg bg-white/5 border border-white/10 text-white placeholder-slate-500 focus:outline-none focus:border-amber-400"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <select
                      value={state}
                      onChange={(e) => setState(e.target.value)}
                      className="px-2.5 py-1.5 rounded-lg bg-[#0d1220] border border-white/10 text-white focus:outline-none focus:border-amber-400"
                    >
                      <option value="Andhra Pradesh">Andhra Pradesh</option>
                      <option value="Telangana">Telangana</option>
                    </select>
                    <select
                      value={status}
                      onChange={(e) => setStatus(e.target.value)}
                      className="px-2.5 py-1.5 rounded-lg bg-[#0d1220] border border-white/10 text-white focus:outline-none focus:border-amber-400"
                    >
                      <option value="OPEN">OPEN</option>
                      <option value="MODERATE">MODERATE</option>
                      <option value="CROWDED">CROWDED</option>
                      <option value="ALERT">ALERT</option>
                    </select>
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      required
                      maxLength={240}
                      value={visitorNote}
                      onChange={(e) => setVisitorNote(e.target.value)}
                      placeholder="Gate queue, road, or weather condition..."
                      className="flex-1 px-2.5 py-1.5 rounded-lg bg-white/5 border border-white/10 text-white placeholder-slate-500 focus:outline-none focus:border-amber-400"
                    />
                    <button
                      type="submit"
                      disabled={posting}
                      className="px-3 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold flex items-center gap-1 cursor-pointer disabled:opacity-50"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>{posting ? 'Sending' : 'Post'}</span>
                    </button>
                  </div>
                </form>

                {/* Live Rows */}
                <div className="flex flex-col gap-2.5">
                  {(snapshot.rows || []).map((row) => (
                    <div
                      key={row.id}
                      className="p-3 rounded-xl bg-white/[0.025] border border-white/10 flex flex-col gap-1.5 text-xs font-sans-clean"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-white flex items-center gap-1.5">
                          <MapPin className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                          <span>{row.place_name}</span>
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-mono border ${
                            STATUS_BADGE[row.status] || STATUS_BADGE.OPEN
                          }`}
                        >
                          {row.status}
                        </span>
                      </div>
                      <p className="text-slate-300 leading-relaxed">{row.visitor_note}</p>
                      <div className="flex items-center justify-between text-[10px] text-slate-500">
                        <span>
                          {row.district}, {row.state}
                        </span>
                        <span className="flex items-center gap-1">
                          {row.verified_auth && (
                            <ShieldCheck className="w-3 h-3 text-emerald-400" title="Neon Auth verified" />
                          )}
                          <span>{row.actor_name}</span>
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </motion.aside>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
