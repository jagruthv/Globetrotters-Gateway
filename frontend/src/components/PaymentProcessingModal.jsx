import React, { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, CheckCircle2, Calendar, Lock } from 'lucide-react';
import confetti from 'canvas-confetti';
import { generateCryptographicPassToken, formatPassDate } from '../utils/cryptoPassService';
import { CHECKPOINTS } from '../utils/checkpointData';
import { bookingService, authService } from '../services/api';

const TODAY_ISO = new Date().toISOString().split('T')[0];
const TOMORROW_ISO = new Date(Date.now() + 86400000).toISOString().split('T')[0];
const PAYMENT_DURATION_SECONDS = 5;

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

function PaymentModalContent({ onClose, bookingDetails, onPaymentSuccess }) {
  const [selectedVisitDate, setSelectedVisitDate] = useState(() => {
    if (bookingDetails?.date && /^\d{4}-\d{2}-\d{2}$/.test(String(bookingDetails.date))) {
      return String(bookingDetails.date);
    }
    return bookingDetails?.date === 'Tomorrow' ? TOMORROW_ISO : TODAY_ISO;
  });
  const [stage, setStage] = useState('review'); // 'review' | 'processing' | 'done'
  const [secondsLeft, setSecondsLeft] = useState(PAYMENT_DURATION_SECONDS);
  const [issuedPass, setIssuedPass] = useState(null);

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

  const circuitName = bookingDetails?.circuitName || 'Circuit Pass';

  const finalizePass = useCallback(async () => {
    const randomCode = Math.random().toString(36).substring(2, 7).toUpperCase();
    let refNumber = `GT-${new Date().getFullYear()}-${randomCode}`;
    const destinations = bookingDetails?.destinations || ['Heritage Gate'];
    const touristName = bookingDetails?.touristName || 'Traveler';
    const numTourists = bookingDetails?.touristCount || 1;
    const startDate = /^\d{4}-\d{2}-\d{2}$/.test(selectedVisitDate) ? selectedVisitDate : TODAY_ISO;
    const durationDays = Math.max(1, parseInt(bookingDetails?.durationDays || bookingDetails?.days || 1, 10));
    const validUntil = new Date(new Date(startDate + 'T00:00:00').getTime() + (durationDays - 1) * 86400000).toISOString().split('T')[0];

    const user = authService.getCurrentUser();
    const serverCircuitId = bookingDetails?.backendCircuitId || (Number(bookingDetails?.circuitId) > 0 ? Number(bookingDetails.circuitId) : null);
    if (user && !user.isGuest && serverCircuitId) {
      try {
        const created = await bookingService.checkout(serverCircuitId, numTourists, startDate);
        if (created?.bookingReference) refNumber = created.bookingReference;
      } catch {
        // Offline / custom routes fall back to local signed pass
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

    const passPayload = {
      reference: refNumber,
      token: signedToken,
      qrPayload: signedToken,
      passId: refNumber,
      circuitId: targetPlaceId,
      circuitName,
      touristName,
      touristCount: numTourists,
      gateFeeTotal: parsedAmount === 0 ? 'Free (₹0)' : `₹${parsedAmount}.00`,
      validFrom: startDate,
      validUntil,
      durationDays,
      validityLabel: durationDays === 1 ? `Valid ${startDate}` : `Valid ${startDate} to ${validUntil}`,
      placesAllowed: destinations,
      destinations,
      status: parsedAmount === 0 ? 'FREE_ENTRY_PASS' : 'CONFIRMED',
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
      confetti({ particleCount: 45, spread: 50, origin: { y: 0.6 }, disableForReducedMotion: true, useWorker: false });
    } catch {
      // ignore
    }

    setIssuedPass(passPayload);
    setStage('done');
  }, [bookingDetails, circuitName, parsedAmount, selectedVisitDate]);

  useEffect(() => {
    if (stage !== 'processing') return undefined;
    if (secondsLeft <= 0) {
      const finishTimer = setTimeout(() => {
        finalizePass();
      }, 0);
      return () => clearTimeout(finishTimer);
    }
    const tick = setTimeout(() => {
      setSecondsLeft((prev) => prev - 1);
    }, 1000);
    return () => clearTimeout(tick);
  }, [stage, secondsLeft, finalizePass]);

  useEffect(() => {
    if (stage !== 'done' || !issuedPass) return undefined;
    const redirectTimer = setTimeout(() => {
      if (onPaymentSuccess) onPaymentSuccess(issuedPass);
    }, 900);
    return () => clearTimeout(redirectTimer);
  }, [stage, issuedPass, onPaymentSuccess]);

  const handlePayClick = () => {
    if (parsedAmount === 0) {
      finalizePass();
      return;
    }
    setSecondsLeft(PAYMENT_DURATION_SECONDS);
    setStage('processing');
  };

  const progressPct = ((PAYMENT_DURATION_SECONDS - secondsLeft) / PAYMENT_DURATION_SECONDS) * 100;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
      <motion.div
        initial={{ opacity: 0, scale: 0.97, y: 8 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.97, y: 8 }}
        className="relative w-full max-w-md bg-[#0B0F17] border border-white/10 rounded-2xl p-6 text-white font-sans-clean flex flex-col gap-5"
      >
        {stage === 'review' && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="absolute top-4 right-4 w-8 h-8 rounded-full bg-white/5 hover:bg-white/10 border border-white/10 flex items-center justify-center text-slate-400 hover:text-white transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        )}

        {stage === 'review' && (
          <>
            <div className="flex flex-col gap-1 pr-8">
              <h3 className="text-lg font-semibold text-white">
                {parsedAmount === 0 ? 'Issue Free Pass' : 'Confirm Pass'}
              </h3>
              <p className="text-xs text-slate-400">
                {circuitName}
              </p>
            </div>

            <div className="p-4 rounded-xl bg-[#0E121A] border border-white/8 flex flex-col gap-3 text-xs">
              <div className="flex items-center justify-between border-b border-white/5 pb-2.5">
                <span className="text-slate-400">Traveler</span>
                <span className="font-medium text-white">{bookingDetails?.touristName || 'Traveler'}</span>
              </div>

              <div className="flex flex-col gap-2 border-b border-white/5 pb-3">
                <div className="flex items-center justify-between">
                  <span className="text-slate-400">Visit Date</span>
                  <span className="text-[#E5C158] font-mono text-[11px] flex items-center gap-1.5">
                    <Calendar className="w-3 h-3" />
                    <span>{formatPassDate(selectedVisitDate)}</span>
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedVisitDate(TODAY_ISO)}
                    className={`py-1.5 px-2 rounded-lg text-xs transition-colors cursor-pointer ${
                      selectedVisitDate === TODAY_ISO ? 'bg-[#E5C158] text-[#080A0F] font-semibold' : 'bg-white/5 hover:bg-white/10 text-slate-300'
                    }`}
                  >
                    Today
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedVisitDate(TOMORROW_ISO)}
                    className={`py-1.5 px-2 rounded-lg text-xs transition-colors cursor-pointer ${
                      selectedVisitDate === TOMORROW_ISO ? 'bg-[#E5C158] text-[#080A0F] font-semibold' : 'bg-white/5 hover:bg-white/10 text-slate-300'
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
                    className="py-1 px-1.5 rounded-lg bg-white/5 text-white text-[11px] font-mono border border-white/10 focus:outline-none focus:border-[#E5C158] cursor-pointer text-center"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between pt-0.5">
                <span className="text-slate-300">Total</span>
                <span className="text-lg font-semibold text-[#E5C158] font-mono tabular-nums">
                  {parsedAmount === 0 ? 'Free' : `₹${parsedAmount}`}
                </span>
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={handlePayClick}
                className="w-full py-3 rounded-xl bg-[#E5C158] hover:bg-[#edd074] text-[#080A0F] font-semibold text-xs flex items-center justify-center gap-2 cursor-pointer transition-colors"
              >
                <Lock className="w-3.5 h-3.5" />
                <span>{parsedAmount === 0 ? 'Get Free Pass' : `Pay ₹${parsedAmount}`}</span>
              </button>

              <button
                type="button"
                onClick={onClose}
                className="py-2 text-slate-400 hover:text-white text-xs cursor-pointer text-center"
              >
                Cancel
              </button>
            </div>
          </>
        )}

        {stage === 'processing' && (
          <div className="py-8 flex flex-col items-center text-center gap-5">
            <div className="w-12 h-12 rounded-full border border-[#E5C158]/40 flex items-center justify-center font-mono text-base font-semibold text-[#E5C158]">
              {secondsLeft}s
            </div>
            <div className="flex flex-col gap-1">
              <h3 className="text-base font-semibold text-white">Processing Payment</h3>
              <p className="text-xs text-slate-400">Issuing pass for ₹{parsedAmount}</p>
            </div>
            <div className="w-full h-1 bg-white/10 rounded-full overflow-hidden">
              <div
                className="h-full bg-[#E5C158] transition-all duration-700 ease-out"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>
        )}

        {stage === 'done' && (
          <div className="py-8 flex flex-col items-center text-center gap-4">
            <div className="w-12 h-12 rounded-full bg-[#E5C158]/15 border border-[#E5C158]/40 flex items-center justify-center text-[#E5C158]">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <div className="flex flex-col gap-1">
              <h3 className="text-base font-semibold text-white">Payment Done</h3>
              <p className="text-xs text-slate-400 font-mono">{issuedPass?.reference}</p>
            </div>
            {issuedPass && (
              <button
                type="button"
                onClick={() => onPaymentSuccess && onPaymentSuccess(issuedPass)}
                className="mt-1 px-6 py-2.5 rounded-xl bg-[#E5C158] hover:bg-[#edd074] text-[#080A0F] font-semibold text-xs cursor-pointer"
              >
                Open Pass
              </button>
            )}
          </div>
        )}
      </motion.div>
    </div>
  );
}
