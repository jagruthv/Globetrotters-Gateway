import React, { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, CheckCircle2, Calendar, AlertTriangle, QrCode, ExternalLink, Ticket } from 'lucide-react';
import QRCode from 'qrcode';
import confetti from 'canvas-confetti';
import { generateCryptographicPassToken, formatPassDate } from '../utils/cryptoPassService';
import { CHECKPOINTS } from '../utils/checkpointData';
import { bookingService, authService } from '../services/api';

const MERCHANT_UPI_VPA = (import.meta.env.VITE_UPI_VPA || '').trim();
const MERCHANT_UPI_NAME = 'Globetrotter Gateway';

const TODAY_ISO = new Date().toISOString().split('T')[0];
const TOMORROW_ISO = new Date(Date.now() + 86400000).toISOString().split('T')[0];

function playSuccessTone() {
  try {
    if (localStorage.getItem('gt_sound_enabled') === 'false') return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.type = 'sine';
    osc.frequency.setValueAtTime(523.25, ctx.currentTime);
    osc.frequency.setValueAtTime(783.99, ctx.currentTime + 0.12);
    gain.gain.setValueAtTime(0.1, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
    osc.start();
    osc.stop(ctx.currentTime + 0.35);
  } catch {
    // Ignore audio restrictions
  }
}

export default function PaymentProcessingModal(props) {
  return (
    <AnimatePresence>
      {props.isOpen ? (
        <PaymentModalContent
          key={`${props.bookingDetails?.circuitName || 'pass'}-${props.bookingDetails?.date || ''}`}
          onClose={props.onClose}
          bookingDetails={props.bookingDetails}
          onPaymentSuccess={props.onPaymentSuccess}
        />
      ) : null}
    </AnimatePresence>
  );
}

function PaymentModalContent({
  onClose,
  bookingDetails,
  onPaymentSuccess
}) {
  const [selectedVisitDate, setSelectedVisitDate] = useState(() => {
    if (bookingDetails?.date && /^\d{4}-\d{2}-\d{2}$/.test(String(bookingDetails.date))) {
      return String(bookingDetails.date);
    }
    return bookingDetails?.date === 'Tomorrow' ? TOMORROW_ISO : TODAY_ISO;
  });
  const [utrReference, setUtrReference] = useState('');
  const [upiQrState, setUpiQrState] = useState({ uri: '', url: '' });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState(null);

  const rawVal = bookingDetails?.totalAmount !== undefined ? bookingDetails.totalAmount : bookingDetails?.price;
  let parsedAmount = 0;
  if (rawVal !== undefined && rawVal !== null) {
    if (rawVal === 0 || rawVal === '0' || rawVal === '₹0' || String(rawVal).toLowerCase().includes('free')) {
      parsedAmount = 0;
    } else {
      const parsed = parseFloat(String(rawVal).replace(/[^0-9.]/g, ''));
      parsedAmount = Number.isFinite(parsed) ? parsed : 0;
    }
  }

  const circuitName = bookingDetails?.circuitName || 'Monument Pass';
  const upiIntentUri = MERCHANT_UPI_VPA && parsedAmount > 0
    ? `upi://pay?pa=${encodeURIComponent(MERCHANT_UPI_VPA)}&pn=${encodeURIComponent(MERCHANT_UPI_NAME)}&am=${parsedAmount.toFixed(2)}&cu=INR&tn=${encodeURIComponent(circuitName.slice(0, 40))}`
    : '';

  useEffect(() => {
    if (!upiIntentUri) return undefined;
    let active = true;
    QRCode.toDataURL(upiIntentUri, { width: 220, margin: 1 })
      .then((url) => { if (active) setUpiQrState({ uri: upiIntentUri, url }); })
      .catch(() => { if (active) setUpiQrState({ uri: upiIntentUri, url: '' }); });
    return () => { active = false; };
  }, [upiIntentUri]);

  const upiQrUrl = upiIntentUri && upiQrState.uri === upiIntentUri ? upiQrState.url : '';

  const issuePass = useCallback(async (mode) => {
    setErrorMsg(null);
    if (mode === 'UPI_DIRECT') {
      const cleanUtr = utrReference.replace(/\s+/g, '');
      if (!/^[A-Za-z0-9]{10,24}$/.test(cleanUtr)) {
        setErrorMsg('Enter your 12-character UPI UTR transaction ID.');
        return;
      }
    }

    setIsSubmitting(true);
    try {
      const randomCode = Math.random().toString(36).substring(2, 7).toUpperCase();
      let refNumber = `GT-${new Date().getFullYear()}-${randomCode}`;
      const destinations = bookingDetails?.destinations || ['Heritage Gate'];
      const touristName = bookingDetails?.touristName || 'Traveler';
      const numTourists = bookingDetails?.touristCount || 1;
      const startDate = /^\d{4}-\d{2}-\d{2}$/.test(selectedVisitDate) ? selectedVisitDate : TODAY_ISO;
      const durationDays = Math.max(1, parseInt(bookingDetails?.durationDays || bookingDetails?.days || 1, 10));
      const validUntil = new Date(new Date(startDate + 'T00:00:00').getTime() + (durationDays - 1) * 86400000).toISOString().split('T')[0];

      // Persist booking on backend when signed in with an active server circuit
      const user = authService.getCurrentUser();
      const serverCircuitId = bookingDetails?.backendCircuitId || (Number(bookingDetails?.circuitId) > 0 ? Number(bookingDetails.circuitId) : null);
      if (user && !user.isGuest && serverCircuitId) {
        try {
          const created = await bookingService.checkout(serverCircuitId, numTourists, startDate);
          if (created?.bookingReference) refNumber = created.bookingReference;
        } catch {
          // Offline / custom corridor routes fall back cleanly to HMAC-signed offline pass
        }
      }

      let targetPlaceId = Number(bookingDetails?.circuitId || bookingDetails?.placeId || 0);
      if (!targetPlaceId) {
        const isMulti = Array.isArray(destinations) && destinations.length > 1;
        if (isMulti) {
          targetPlaceId = 0;
        } else {
          const destText = [circuitName, ...(Array.isArray(destinations) ? destinations : [])].join(' ').toLowerCase();
          const matchedCp = CHECKPOINTS.find((cp) => destText.includes(cp.keyword) || destText.includes(cp.name.toLowerCase()));
          targetPlaceId = matchedCp ? matchedCp.id : 1;
        }
      }

      let signedToken = refNumber;
      try {
        signedToken = await generateCryptographicPassToken(refNumber, targetPlaceId, numTourists, startDate, validUntil);
      } catch {
        signedToken = refNumber;
      }

      const feeLabel = parsedAmount === 0
        ? 'Free Entry (₹0)'
        : mode === 'UPI_DIRECT'
          ? `₹${parsedAmount}.00 (UPI UTR: ${utrReference.trim()})`
          : `₹${parsedAmount}.00 (Pay at Gate Counter)`;

      const passPayload = {
        reference: refNumber,
        token: signedToken,
        qrPayload: signedToken,
        passId: refNumber,
        circuitId: targetPlaceId,
        circuitName,
        touristName,
        touristCount: numTourists,
        gateFeeTotal: feeLabel,
        utrReference: mode === 'UPI_DIRECT' ? utrReference.trim() : null,
        validFrom: startDate,
        validUntil,
        durationDays,
        validityLabel: durationDays === 1 ? `Valid ${startDate}` : `Valid ${startDate} to ${validUntil}`,
        placesAllowed: destinations,
        destinations,
        status: parsedAmount === 0
          ? 'FREE_ENTRY_PASS'
          : mode === 'UPI_DIRECT'
            ? 'UPI_REFERENCE_SUBMITTED'
            : 'PAY_AT_GATE',
      };

      try {
        const stored = localStorage.getItem('globetrotter_passes');
        const list = stored ? JSON.parse(stored) : [];
        const updated = [passPayload, ...(Array.isArray(list) ? list.filter((p) => p && p.reference !== passPayload.reference) : [])];
        localStorage.setItem('globetrotter_passes', JSON.stringify(updated));
      } catch {
        // ignore storage quota errors
      }

      playSuccessTone();
      try {
        confetti({ particleCount: 55, spread: 55, origin: { y: 0.6 }, disableForReducedMotion: true, useWorker: false });
      } catch {
        // ignore
      }

      if (onPaymentSuccess) onPaymentSuccess(passPayload);
    } finally {
      setIsSubmitting(false);
    }
  }, [bookingDetails, circuitName, onPaymentSuccess, parsedAmount, selectedVisitDate, utrReference]);

  return (
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
        <motion.div
          initial={{ opacity: 0, scale: 0.96, y: 8 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.96, y: 8 }}
          className="relative w-full max-w-md bg-[#0B0F17] border border-white/10 rounded-2xl p-6 shadow-2xl text-white font-sans-clean flex flex-col gap-4 max-h-[92vh] overflow-y-auto"
        >
          <button
            onClick={onClose}
            disabled={isSubmitting}
            aria-label="Close"
            className="absolute top-4 right-4 w-8 h-8 rounded-full bg-white/5 hover:bg-white/10 border border-white/10 flex items-center justify-center text-slate-400 hover:text-white transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>

          <div className="flex flex-col gap-1 pr-8">
            <h3 className="text-lg font-bold text-white">
              {parsedAmount === 0 ? 'Issue Free Pass' : 'Confirm Gate Pass'}
            </h3>
            <p className="text-xs text-slate-400">
              {parsedAmount === 0
                ? 'Choose your visit date to generate your QR pass.'
                : 'Zero platform fee. Pay directly via UPI or at the gate counter.'}
            </p>
          </div>

          <div className="p-4 rounded-xl bg-[#0E121A] border border-white/10 flex flex-col gap-2.5 text-xs">
            <div className="flex items-center justify-between border-b border-white/5 pb-2">
              <span className="text-slate-400">Visitor</span>
              <span className="font-semibold text-white">{bookingDetails?.touristName || 'Traveler'}</span>
            </div>
            <div className="flex items-center justify-between border-b border-white/5 pb-2">
              <span className="text-slate-400">Pass</span>
              <span className="font-semibold text-amber-300 truncate max-w-[220px]">{circuitName}</span>
            </div>

            <div className="flex flex-col gap-2 border-b border-white/5 pb-2.5">
              <div className="flex items-center justify-between">
                <span className="text-slate-400">Visit Date</span>
                <span className="text-amber-400 font-semibold font-mono text-[11px] flex items-center gap-1">
                  <Calendar className="w-3 h-3" />
                  <span>{formatPassDate(selectedVisitDate)}</span>
                </span>
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                <button
                  type="button"
                  onClick={() => setSelectedVisitDate(TODAY_ISO)}
                  className={`py-1.5 px-2 rounded-lg text-xs transition-colors cursor-pointer ${
                    selectedVisitDate === TODAY_ISO ? 'bg-amber-400 text-slate-950 font-bold' : 'bg-white/5 hover:bg-white/10 text-slate-300'
                  }`}
                >
                  Today
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedVisitDate(TOMORROW_ISO)}
                  className={`py-1.5 px-2 rounded-lg text-xs transition-colors cursor-pointer ${
                    selectedVisitDate === TOMORROW_ISO ? 'bg-amber-400 text-slate-950 font-bold' : 'bg-white/5 hover:bg-white/10 text-slate-300'
                  }`}
                >
                  Tomorrow
                </button>
                <input
                  type="date"
                  min={TODAY_ISO}
                  value={selectedVisitDate}
                  onChange={(e) => { if (e.target.value) setSelectedVisitDate(e.target.value); }}
                  aria-label="Select custom date"
                  className="py-1 px-1.5 rounded-lg bg-white/5 text-white text-[11px] font-mono border border-white/10 focus:outline-none focus:border-amber-400 cursor-pointer text-center"
                />
              </div>
            </div>

            <div className="flex items-center justify-between pt-0.5">
              <span className="text-slate-300 font-semibold">Estimated Gate Entry</span>
              <span className="text-lg font-bold text-amber-400 font-mono tabular-nums">
                {parsedAmount === 0 ? 'Free (₹0)' : `₹${parsedAmount}.00`}
              </span>
            </div>
          </div>

          {parsedAmount > 0 && upiIntentUri && (
            <div className="p-4 rounded-xl bg-white/[0.03] border border-white/10 flex flex-col gap-3 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-white flex items-center gap-1.5">
                  <QrCode className="w-4 h-4 text-amber-400" />
                  Direct UPI (0% Fee)
                </span>
                <a
                  href={upiIntentUri}
                  className="text-amber-400 hover:underline inline-flex items-center gap-1 text-[11px]"
                >
                  Open UPI App
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
              {upiQrUrl && (
                <div className="flex justify-center bg-white p-2 rounded-xl w-fit mx-auto">
                  <img src={upiQrUrl} alt="Direct UPI payment QR" className="w-36 h-36" />
                </div>
              )}
              <input
                type="text"
                value={utrReference}
                onChange={(e) => setUtrReference(e.target.value)}
                placeholder="Enter 12-digit UPI UTR after paying"
                className="w-full px-3 py-2 rounded-lg bg-white/5 border border-white/10 text-white placeholder-slate-500 text-xs font-mono focus:outline-none focus:border-amber-400"
              />
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => issuePass('UPI_DIRECT')}
                className="w-full py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-xs cursor-pointer disabled:opacity-50"
              >
                Confirm UPI Reference & Get Pass
              </button>
            </div>
          )}

          <div className="p-2.5 rounded-xl bg-white/[0.02] border border-white/10 flex items-start gap-2 text-[11px] text-slate-400 leading-relaxed">
            <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
            <span>
              ASI monuments require official counter or asi.payumoney.com tickets. Canyons and temples allow free entry.
            </span>
          </div>

          {errorMsg && (
            <p className="text-xs text-rose-300 bg-rose-500/10 border border-rose-500/20 rounded-xl px-3 py-2">
              {errorMsg}
            </p>
          )}

          <div className="flex flex-col gap-2">
            {parsedAmount === 0 ? (
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => issuePass('FREE_PASS')}
                className="w-full py-3 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-bold text-xs flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>Get Free Pass</span>
              </button>
            ) : (
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => issuePass('PAY_AT_GATE')}
                className="w-full py-3 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-xs flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                <Ticket className="w-4 h-4" />
                <span>Reserve Pass (Pay ₹{parsedAmount} at Gate)</span>
              </button>
            )}

            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="py-1.5 text-slate-400 hover:text-white text-xs cursor-pointer text-center"
            >
              Cancel
            </button>
          </div>
        </motion.div>
      </div>
  );
}
