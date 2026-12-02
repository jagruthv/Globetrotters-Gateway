import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Share2,
  Download,
  Ticket,
  Compass,
  ArrowRight,
  Sun,
  X,
  History,
  FileText,
  Printer,
} from 'lucide-react';
import QRCode from 'qrcode';
import { formatPassDate, formatPassDateShort, getPassDateStatus } from '../utils/cryptoPassService';
import { downloadPassImage } from '../utils/passImageExporter';

export default function HolographicGatePass({ 
  passData = null,
  onExplorePackages,
  onPlanTrip
}) {
  const [qrCodeDataUrl, setQrCodeDataUrl] = useState('');
  const [sunlightScanMode, setSunlightScanMode] = useState(false);
  const [showHistoryModal, setShowHistoryModal] = useState(false);
  const [selectedReceiptPass, setSelectedReceiptPass] = useState(null);
  const [refreshTrigger, setRefreshTrigger] = useState(0);

  // Re-read storage whenever an agent scans and marks a monument visited
  useEffect(() => {
    const handleVisitedUpdate = () => {
      setRefreshTrigger(prev => prev + 1);
    };
    window.addEventListener('pass-visited-updated', handleVisitedUpdate);
    return () => window.removeEventListener('pass-visited-updated', handleVisitedUpdate);
  }, []);

  const allPasses = React.useMemo(() => {
    void refreshTrigger;
    const list = [];
    if (passData && passData.reference !== 'GT-PASS-DEMO' && !passData.token?.includes('e3b0c442')) {
      list.push(passData);
    }
    try {
      const stored = localStorage.getItem('globetrotter_passes');
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed)) {
          const clean = parsed.filter(p => 
            p && p.reference !== 'GT-PASS-DEMO' && !p.token?.includes('e3b0c442')
          );
          clean.forEach(p => {
            if (!list.some(existing => existing.reference === p.reference)) {
              list.push(p);
            }
          });
        }
      }
    } catch {
      // ignore
    }

    return list;
  }, [passData, refreshTrigger]);

  const [selectedPassIndex, setSelectedPassIndex] = useState(() => {
    if (typeof window === 'undefined') return 0;
    const hash = window.location.hash;
    const match = hash.match(/(?:pass|ref|t)=([A-Za-z0-9\-_]+)/i);
    const targetRef = match ? match[1] : null;
    if (targetRef) {
      try {
        const stored = localStorage.getItem('globetrotter_passes');
        const list = stored ? JSON.parse(stored) : [];
        const idx = list.findIndex(p => p?.reference?.toLowerCase() === targetRef.toLowerCase());
        if (idx !== -1) return idx;
      } catch {
        // ignore
      }
    }
    return 0;
  });

  // Synchronize with external browser hash navigation (#pass=APTG-XXXXX or #/verify?t=APTG-XXXXX)
  useEffect(() => {
    const handleHash = () => {
      const hash = window.location.hash;
      const match = hash.match(/(?:pass|ref|t)=([A-Za-z0-9\-_]+)/i);
      const targetRef = match ? match[1] : null;
      if (targetRef && allPasses.length > 0) {
        const idx = allPasses.findIndex(p => p.reference?.toLowerCase() === targetRef.toLowerCase());
        if (idx !== -1) setSelectedPassIndex(idx);
      }
    };
    window.addEventListener('hashchange', handleHash);
    return () => window.removeEventListener('hashchange', handleHash);
  }, [allPasses]);

  // When a new pass is issued or passed via props, focus on the newest pass (index 0)
  const prevPassRef = React.useRef(passData?.reference);
  useEffect(() => {
    if (passData?.reference && passData.reference !== prevPassRef.current) {
      prevPassRef.current = passData.reference;
      setSelectedPassIndex(0);
    }
  }, [passData?.reference]);

  const activePass = allPasses[selectedPassIndex] || allPasses[0] || null;
  const dateStatus = getPassDateStatus(activePass?.validFrom, activePass?.validUntil);

  const visitedPlaces = activePass?.visitedPlaces || [];
  const isAnyVisited = visitedPlaces.length > 0 || Boolean(activePass?.isBorraCavesVisited);

  const isSpotVisited = (spotName) => {
    if (!spotName) return false;
    const s = spotName.toLowerCase();
    if (s.includes('borra') && activePass?.isBorraCavesVisited) return true;
    return visitedPlaces.some((v) => {
      if (!v) return false;
      const vName = (v.name || '').toLowerCase();
      return vName.includes(s) || s.includes(vName);
    });
  };

  // Real Dynamic QR Code Generator (Encodes cryptographic signed ticket token)
  useEffect(() => {
    const tokenPayload = activePass?.qrPayload || activePass?.token || activePass?.reference || activePass?.passId;
    if (!tokenPayload) return;

    let isCurrent = true;
    const qrPayload = typeof window !== 'undefined'
      ? (tokenPayload.startsWith('v1.') ? tokenPayload : `${window.location.origin}/#/verify?t=${encodeURIComponent(tokenPayload)}`)
      : tokenPayload;

    QRCode.toDataURL(qrPayload, {
      width: 480,
      margin: 2,
      color: {
        dark: '#000000',
        light: '#FFFFFF'
      }
    })
    .then((url) => {
      if (isCurrent) setQrCodeDataUrl(url);
    })
    .catch((err) => {
      if (import.meta.env.DEV) console.warn('QR Generator Notice:', err);
      QRCode.toDataURL(tokenPayload, { width: 480, margin: 2 })
        .then((url) => {
          if (isCurrent) setQrCodeDataUrl(url);
        })
        .catch(() => {});
    });

    return () => {
      isCurrent = false;
    };
  }, [activePass?.reference, activePass?.token, activePass?.qrPayload, activePass?.passId]);

  const handleShareWhatsApp = () => {
    if (!activePass) return;
    const shareUrl = `${window.location.origin}/#pass=${encodeURIComponent(activePass.reference)}`;
    const shareText = encodeURIComponent(
      `*Official Entry Pass - Globetrotter Gateway*\n\nTour: ${activePass.circuitName}\nTraveler: ${activePass.touristName}\nBooking ID: ${activePass.reference}\n\nDigital QR pass verification across Andhra Pradesh and Telangana.\nOpen your pass: ${shareUrl}`
    );
    window.open(`https://api.whatsapp.com/send?text=${shareText}`, '_blank');
  };

  // ── Render Tax Invoice Modal ────────────────────────────────────────────────
  const renderReceiptModal = () => {
    if (!selectedReceiptPass) return null;
    const feeStr = String(selectedReceiptPass.gateFeeTotal || '');
    const isFree = feeStr.toLowerCase().includes('free') || feeStr.includes('0.00') || feeStr === '₹0' || feeStr === '0';
    const parsedNumber = parseFloat(feeStr.replace(/[^0-9.]/g, ''));
    const rawPrice = isFree ? 0 : (Number.isFinite(parsedNumber) ? parsedNumber : 0);
    const invoiceNum = `REC-2026-${(selectedReceiptPass.reference || 'GT000').slice(-6)}`;
    const issueDate = selectedReceiptPass.validFrom || new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });

    return (
      <AnimatePresence>
        <div 
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md"
          onClick={() => setSelectedReceiptPass(null)}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 15 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 15 }}
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-lg bg-[#0F141E] border border-white/15 rounded-3xl p-6 sm:p-7 shadow-2xl text-slate-200 font-sans-clean flex flex-col gap-5 max-h-[90vh] overflow-y-auto"
          >
            {/* Receipt Header */}
            <div className="flex items-center justify-between border-b border-white/10 pb-4">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-emerald-500/20 border border-emerald-500/30 flex items-center justify-center text-emerald-300">
                  <FileText className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-white">Pass Receipt Summary</h3>
                  <p className="text-[11px] text-slate-400">Digital route reservation summary</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedReceiptPass(null)}
                className="w-8 h-8 rounded-full bg-white/5 hover:bg-white/10 flex items-center justify-center text-slate-400 hover:text-white transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Receipt Content */}
            <div className="p-4 rounded-2xl bg-white/[0.02] border border-white/5 flex flex-col gap-3 font-mono text-xs">
              <div className="flex items-center justify-between border-b border-white/5 pb-2">
                <span className="text-slate-400">Invoice Number:</span>
                <span className="font-bold text-white">{invoiceNum}</span>
              </div>
              <div className="flex items-center justify-between border-b border-white/5 pb-2">
                <span className="text-slate-400">Issue Date:</span>
                <span className="text-white">{issueDate}</span>
              </div>
              <div className="flex items-center justify-between border-b border-white/5 pb-2">
                <span className="text-slate-400">Traveler:</span>
                <span className="text-[#E5C158] font-medium">{selectedReceiptPass.touristName || 'Traveler'}</span>
              </div>
              <div className="flex items-center justify-between border-b border-white/5 pb-2">
                <span className="text-slate-400">Pass Reference:</span>
                <span className="text-white font-semibold">{selectedReceiptPass.reference}</span>
              </div>
              <div className="flex items-center justify-between border-b border-white/5 pb-2">
                <span className="text-slate-400">Pass:</span>
                <span className="text-white text-right font-sans-clean">{selectedReceiptPass.circuitName || 'Circuit Pass'}</span>
              </div>
              <div className="flex items-center justify-between border-b border-white/5 pb-2">
                <span className="text-slate-400">Amount:</span>
                <span className="text-slate-300">{selectedReceiptPass.gateFeeTotal || 'Free (₹0)'}</span>
              </div>
            </div>

            <div className="p-4 rounded-xl bg-white/[0.02] border border-white/5 flex flex-col gap-2 font-mono text-xs">
              <div className="flex justify-between text-white font-semibold text-sm">
                <span className="font-sans-clean">Total</span>
                <span className="text-[#E5C158]">₹{rawPrice.toFixed(2)}</span>
              </div>
            </div>

            <div className="flex items-center gap-2 pt-1 font-sans-clean">
              <button
                type="button"
                onClick={() => {
                  document.title = `Receipt-${invoiceNum}`;
                  window.print();
                }}
                className="flex-1 py-2.5 px-4 rounded-xl bg-[#E5C158] hover:bg-[#edd074] text-[#080A0F] font-semibold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Print Receipt</span>
              </button>
              <button
                type="button"
                onClick={() => setSelectedReceiptPass(null)}
                className="py-2.5 px-4 rounded-xl bg-white/10 hover:bg-white/20 text-white font-semibold text-xs transition-colors cursor-pointer"
              >
                Close
              </button>
            </div>
          </motion.div>
        </div>
      </AnimatePresence>
    );
  };

  // ── Render Booking History & Wallet Modal ──────────────────────────────────
  const renderHistoryModal = () => (
    <AnimatePresence>
      {showHistoryModal && (
        <div 
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md"
          onClick={() => setShowHistoryModal(false)}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 15 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 15 }}
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-2xl bg-[#0B0F17] border border-white/10 rounded-3xl p-6 sm:p-7 shadow-2xl text-white font-sans-clean flex flex-col gap-5 max-h-[85vh] overflow-hidden"
          >
            <div className="flex items-center justify-between border-b border-white/10 pb-4">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-amber-400/20 border border-amber-400/30 flex items-center justify-center text-amber-300">
                  <History className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-white">My Pass Wallet & Booking History</h3>
                  <p className="text-xs text-slate-400">Verified offline tickets across Andhra Pradesh & Telangana</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowHistoryModal(false)}
                className="w-8 h-8 rounded-full bg-white/5 hover:bg-white/10 flex items-center justify-center text-slate-400 hover:text-white transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="overflow-y-auto space-y-3 pr-1 scrollbar-none flex-1">
              {allPasses.length === 0 ? (
                <p className="text-xs text-slate-400 text-center py-8">No booking history available yet.</p>
              ) : (
                allPasses.map((pass, idx) => {
                  const isSelected = selectedPassIndex === idx;
                  return (
                    <div
                      key={pass.reference || idx}
                      className={`p-4 rounded-2xl border transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                        isSelected
                          ? 'bg-amber-400/10 border-amber-400/40 text-white'
                          : 'bg-white/[0.02] border-white/5 hover:border-white/15'
                      }`}
                    >
                      <div className="flex flex-col gap-1">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-sm text-white">
                            {pass.circuitName || pass.destination || 'Corridor Gate Pass'}
                          </span>
                          <span className="px-2 py-0.5 rounded-full bg-white/5 border border-white/10 text-[10px] font-mono text-amber-300">
                            {pass.reference}
                          </span>
                        </div>
                        <div className="text-xs text-slate-400 flex flex-wrap items-center gap-2 font-mono">
                          <span>Admit: {pass.touristName}</span>
                          <span>•</span>
                          <span>Valid: {pass.validFrom} to {pass.validUntil}</span>
                          <span>•</span>
                          <span className="text-emerald-400 font-semibold">{pass.gateFeeTotal}</span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedPassIndex(idx);
                            setShowHistoryModal(false);
                          }}
                          className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer font-sans-clean ${
                            isSelected
                              ? 'bg-amber-400 text-slate-950 shadow-md'
                              : 'bg-white/10 text-white hover:bg-white/20'
                          }`}
                        >
                          {isSelected ? 'Viewing Pass' : 'View Pass'}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedReceiptPass(pass);
                          }}
                          className="p-1.5 rounded-xl bg-white/5 hover:bg-white/10 text-slate-300 hover:text-white border border-white/10 transition-colors cursor-pointer"
                          title="View Receipt"
                        >
                          <FileText className="w-3.5 h-3.5 text-[#E5C158]" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedPassIndex(idx);
                            setShowHistoryModal(false);
                            setTimeout(() => {
                              document.title = `Globetrotter-Gate-Pass-${pass.reference}`;
                              window.print();
                            }, 200);
                          }}
                          className="p-1.5 rounded-xl bg-white/5 hover:bg-white/10 text-slate-300 hover:text-white border border-white/10 transition-colors cursor-pointer"
                          title="Download PDF"
                        >
                          <Download className="w-3.5 h-3.5 text-amber-400" />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            <div className="pt-3 border-t border-white/5 flex items-center justify-between text-xs text-slate-400 font-sans-clean">
              <span>Total Bookings: {allPasses.length}</span>
              <button
                type="button"
                onClick={() => setShowHistoryModal(false)}
                className="px-4 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer"
              >
                Close History
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );

  // EMPTY STATE: User hasn't bought any pass yet
  if (!activePass) {
    return (
      <section className="relative w-full py-20 px-4 md:px-12 bg-[#080A0F] text-slate-200">
        <div className="max-w-2xl mx-auto flex flex-col items-center text-center gap-6 p-8 sm:p-12 rounded-[2rem] bg-[#0E121A] border border-white/10 shadow-2xl">
          <div className="w-16 h-16 rounded-2xl bg-amber-500/15 border border-amber-400/30 flex items-center justify-center text-amber-400">
            <Ticket className="w-8 h-8" />
          </div>

          <div className="flex flex-col gap-2">
            <h3 className="text-2xl sm:text-3xl font-bold text-white font-sans-clean">
              No Active Pass
            </h3>
            <p className="text-xs sm:text-sm text-slate-400 max-w-md mx-auto leading-relaxed font-sans-clean">
              Pick a route package or build a trip plan to generate your QR gate pass.
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            {allPasses.length > 0 && (
              <button
                onClick={() => setShowHistoryModal(true)}
                className="px-6 py-3 rounded-full bg-amber-400/20 hover:bg-amber-400/30 border border-amber-400/50 text-amber-300 font-bold text-xs flex items-center gap-2 cursor-pointer font-sans-clean active:scale-[0.98] transition-all"
                title="View your stored passes, past bookings, and tax receipts"
              >
                <History className="w-4 h-4 text-amber-300" />
                <span>View Stored Passes & Receipts ({allPasses.length})</span>
              </button>
            )}

            {onExplorePackages && (
              <button
                onClick={onExplorePackages}
                className="px-6 py-3 rounded-full bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-xs flex items-center gap-2 shadow-md cursor-pointer font-sans-clean active:scale-[0.98] transition-all"
              >
                <Compass className="w-4 h-4 text-slate-950" />
                <span>Explore Tour Packages</span>
              </button>
            )}

            {onPlanTrip && (
              <button
                onClick={onPlanTrip}
                className="px-6 py-3 rounded-full bg-white/[0.05] hover:bg-white/[0.08] border border-white/10 text-white font-semibold text-xs flex items-center gap-2 transition-colors cursor-pointer font-sans-clean active:scale-[0.98]"
              >
                <span>Plan Custom Trip with AI</span>
                <ArrowRight className="w-3.5 h-3.5 text-amber-400" />
              </button>
            )}
          </div>
        </div>
        {renderHistoryModal()}
        {renderReceiptModal()}
      </section>
    );
  }

  return (
    <section className="relative w-full py-24 px-4 md:px-12 bg-[#080A0F] text-slate-200">
      <div className="max-w-3xl mx-auto flex flex-col items-center gap-8">
        
        {/* Calm Header */}
        <div className="print:hidden flex flex-col items-center text-center gap-2">
          {allPasses.length > 1 && (
            <button
              type="button"
              onClick={() => setShowHistoryModal(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 text-xs text-slate-300 cursor-pointer mb-1"
            >
              <History className="w-3.5 h-3.5 text-[#E5C158]" />
              <span>All Passes ({allPasses.length})</span>
            </button>
          )}
          <h2 className="text-3xl sm:text-4xl font-semibold tracking-tight text-white font-sans-clean">
            Digital Pass
          </h2>
          <p className="text-sm text-slate-400 font-sans-clean">
            Show this QR code at the gate. Saved offline on your device.
          </p>
        </div>

        {/* Multi-Pass Switcher */}
        {allPasses.length > 1 && (
          <div className="print:hidden flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none w-full justify-center">
            {allPasses.map((p, idx) => (
              <button
                key={p.reference || idx}
                onClick={() => setSelectedPassIndex(idx)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-sans-clean shrink-0 transition-colors cursor-pointer ${
                  selectedPassIndex === idx
                    ? 'bg-[#E5C158] text-[#080A0F] font-semibold'
                    : 'bg-white/[0.04] hover:bg-white/[0.08] text-slate-300 border border-white/10'
                }`}
              >
                {p.circuitName || p.destination || p.reference}
              </button>
            ))}
          </div>
        )}

        {/* Verification Hash Notice */}
        {typeof window !== 'undefined' && window.location.hash.toLowerCase().includes('verify') && (
          <div className={`print:hidden w-full px-4 py-3 rounded-xl border text-xs flex items-center justify-between ${
            dateStatus.isExpired
              ? 'bg-rose-500/10 border-rose-500/30 text-rose-200'
              : dateStatus.isFuture
                ? 'bg-[#E5C158]/10 border-[#E5C158]/30 text-[#E5C158]'
                : 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
          }`}>
            <span>
              {dateStatus.isFuture
                ? `Scheduled for ${formatPassDate(dateStatus.validFrom)}.`
                : dateStatus.isExpired
                  ? `Expired on ${formatPassDate(dateStatus.validUntil)}.`
                  : `Valid today (${formatPassDateShort(dateStatus.todayIso)}).`}
            </span>
            <span className="font-mono uppercase text-[10px] font-semibold">
              {dateStatus.isFuture ? 'Upcoming' : dateStatus.isExpired ? 'Expired' : 'Active'}
            </span>
          </div>
        )}

        {/* MATTE OBSIDIAN DIGITAL PASS */}
        <motion.div
          id="printable-gate-ticket"
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4 }}
          className="printable-ticket-card relative w-full bg-[#0E121A] border border-white/10 rounded-2xl overflow-hidden text-slate-100"
        >
          {/* Thin single warm-gold top rule */}
          <div className="print:hidden h-[2px] w-full bg-[#E5C158]/80" />

          {/* Print Header */}
          <div className="hidden print:block p-5 border-b-2 border-slate-900 text-center">
            <div className="text-lg font-bold text-slate-950 uppercase">
              Globetrotter Gateway Pass
            </div>
            <div className="text-[10px] text-slate-600 font-mono mt-1">
              {activePass.reference}
            </div>
          </div>

          <div className="p-6 sm:p-8 flex flex-col gap-6">
            {/* Title + Reference + Status */}
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 border-b border-white/8 pb-5">
              <div className="flex flex-col gap-1">
                <span className="text-xs font-mono text-[#E5C158]">{activePass.reference}</span>
                <h3 className="text-2xl font-semibold text-white tracking-tight font-sans-clean">
                  {activePass.circuitName}
                </h3>
              </div>

              <span className={`px-3 py-1 rounded-full text-[11px] font-mono border shrink-0 self-start ${
                dateStatus.isFuture
                  ? 'bg-[#E5C158]/10 border-[#E5C158]/30 text-[#E5C158]'
                  : dateStatus.isExpired
                    ? 'bg-rose-500/10 border-rose-500/30 text-rose-300'
                    : 'bg-white/[0.04] border-white/15 text-emerald-400'
              }`}>
                {dateStatus.isFuture
                  ? `Starts ${formatPassDateShort(dateStatus.validFrom)}`
                  : dateStatus.isExpired
                    ? 'Expired'
                    : 'Active Today'}
              </span>
            </div>

            {/* Clean 2x2 / 4-column Metadata */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs font-sans-clean">
              <div className="flex flex-col gap-0.5">
                <span className="text-[11px] text-slate-500">Traveler</span>
                <span className="font-medium text-white truncate">{activePass.touristName}</span>
              </div>
              <div className="flex flex-col gap-0.5">
                <span className="text-[11px] text-slate-500">Visit Date</span>
                <span className="font-medium text-white">{formatPassDate(dateStatus.validFrom)}</span>
              </div>
              <div className="flex flex-col gap-0.5">
                <span className="text-[11px] text-slate-500">Checkpoint</span>
                <span className="font-medium text-white">Gate 01</span>
              </div>
              <div className="flex flex-col gap-0.5">
                <span className="text-[11px] text-slate-500">Amount</span>
                <span className="font-medium text-[#E5C158] font-mono">{activePass.gateFeeTotal}</span>
              </div>
            </div>

            {/* Included Stops (Minimal tags) */}
            {activePass.placesAllowed && activePass.placesAllowed.length > 0 && (
              <div className="flex flex-col gap-2 pt-2 border-t border-white/8">
                <span className="text-[11px] text-slate-500">Stops Included</span>
                <div className="flex flex-wrap gap-2">
                  {activePass.placesAllowed.map((p) => {
                    const isRedeemed = isSpotVisited(p);
                    return (
                      <span
                        key={p}
                        className={`px-3 py-1 rounded-full text-xs border ${
                          isRedeemed
                            ? 'bg-emerald-500/10 border-emerald-500/25 text-emerald-300 line-through'
                            : 'bg-white/[0.03] border-white/10 text-slate-300'
                        }`}
                      >
                        {p}
                      </span>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Dynamic Visited Status */}
            {visitedPlaces.length > 0 && (
              <div className="flex flex-col gap-1.5 text-xs">
                {visitedPlaces.map((v, idx) => (
                  <div key={v.placeId || v.name || idx} className="px-3.5 py-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/25 flex items-center justify-between text-emerald-300">
                    <span>{v.name} — Visited</span>
                    <span className="font-mono text-[11px]">{v.time || 'Used'}</span>
                  </div>
                ))}
              </div>
            )}

            {/* QR Section */}
            <div className="flex flex-col sm:flex-row items-center justify-between gap-6 p-5 rounded-xl bg-[#080A0F] border border-white/8">
              <div className="flex items-center gap-5">
                <div className="w-32 h-32 bg-white p-2 rounded-xl flex items-center justify-center shrink-0">
                  {qrCodeDataUrl ? (
                    <img
                      src={qrCodeDataUrl}
                      alt="Scannable Pass QR Code"
                      className="w-full h-full object-contain"
                    />
                  ) : (
                    <div className="w-full h-full bg-slate-200 rounded-lg" />
                  )}
                </div>
                <div className="flex flex-col gap-2">
                  <span className="text-sm font-medium text-white">Entry QR</span>
                  <span className="text-xs text-[#E5C158] font-mono">{activePass.reference}</span>
                  {isAnyVisited && (
                    <span className="text-[11px] text-slate-400">Single-use stops marked as visited.</span>
                  )}
                  <button
                    type="button"
                    onClick={() => setSunlightScanMode(true)}
                    className="print:hidden mt-1 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.1] border border-white/10 text-white text-xs cursor-pointer w-fit"
                  >
                    <Sun className="w-3.5 h-3.5 text-[#E5C158]" />
                    <span>Bright QR</span>
                  </button>
                </div>
              </div>

              <div className="print:hidden flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => downloadPassImage(activePass, qrCodeDataUrl)}
                  className="px-4 py-2.5 rounded-xl bg-[#E5C158] hover:bg-[#edd074] text-[#080A0F] font-semibold text-xs flex items-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Save PNG</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    document.title = `Globetrotter-Gate-Pass-${activePass.reference}`;
                    window.print();
                  }}
                  className="px-3.5 py-2.5 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-white text-xs flex items-center gap-1.5 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Print</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedReceiptPass(activePass)}
                  className="px-3.5 py-2.5 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-slate-300 text-xs cursor-pointer"
                >
                  Receipt
                </button>
                <button
                  type="button"
                  onClick={handleShareWhatsApp}
                  className="px-3.5 py-2.5 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-slate-300 text-xs flex items-center gap-1 cursor-pointer"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  <span>Share</span>
                </button>
              </div>
            </div>

            <div className="hidden print:flex justify-between pt-3 border-t border-slate-900 text-[10px] text-slate-700 font-mono">
              <span>Ref: {activePass.reference}</span>
              <span>Tourist Helpline: 1363</span>
            </div>
          </div>
        </motion.div>

        <p className="print:hidden text-xs text-slate-500 text-center font-sans-clean">
          ASI sites require counter or asi.payumoney.com tickets. Natural sites allow free entry.
        </p>

      </div>

      {/* Outdoor High-Contrast Sunlight Scan Mode Modal */}
      {sunlightScanMode && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-white/95 backdrop-blur-md text-slate-950 font-sans-clean select-none">
          <div className="relative w-full max-w-sm flex flex-col items-center text-center gap-4 p-6 bg-white border-4 border-slate-950 rounded-3xl shadow-2xl">
            <button
              onClick={() => setSunlightScanMode(false)}
              className="absolute top-4 right-4 p-2 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-800 transition-colors cursor-pointer"
              aria-label="Close Sunlight Scan Mode"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex flex-col items-center gap-1 pt-2">
              <span className="px-3 py-1 rounded-full bg-slate-950 text-white text-[11px] font-mono font-medium">
                Gate Scan
              </span>
              <h3 className="text-xl font-black text-slate-950 mt-1">
                {activePass.circuitName}
              </h3>
              <p className="text-xs text-slate-600 font-medium">
                Hold phone toward gate officer scanner or camera
              </p>
            </div>

            {/* Giant Ultra-Crisp High-Contrast QR Code */}
            <div className="w-64 h-64 bg-white p-3 border-4 border-slate-950 rounded-2xl flex items-center justify-center shadow-lg">
              {qrCodeDataUrl && (
                <img
                  src={qrCodeDataUrl}
                  alt="High-Contrast Gate Entry QR Code"
                  className="w-full h-full object-contain"
                />
              )}
            </div>

            <div className="flex flex-col items-center gap-1 w-full bg-slate-100 p-3 rounded-2xl border border-slate-300 font-mono">
              <span className="text-[11px] text-slate-500 font-bold uppercase">Pass Reference</span>
              <span className="text-lg font-black text-slate-950 tracking-wider">
                {activePass.reference}
              </span>
              <span className="text-xs text-slate-700 font-sans-clean font-semibold">
                Admit: {activePass.touristName} (1 Adult)
              </span>
            </div>

            <button
              onClick={() => setSunlightScanMode(false)}
              className="w-full py-3 rounded-2xl bg-slate-950 text-white font-bold text-xs hover:bg-slate-800 transition-colors cursor-pointer shadow-md"
            >
              Return to Standard Pass
            </button>
          </div>
        </div>
      )}

      {renderHistoryModal()}
      {renderReceiptModal()}
    </section>
  );
}
