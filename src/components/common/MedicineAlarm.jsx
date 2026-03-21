import React, { useEffect, useRef, useState } from 'react';
import ReactDOM from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Bell, CheckCircle2, XCircle, Clock, AlarmClock } from 'lucide-react';
import { getTranslation } from '../../utils/i18n';

/**
 * Plays a looping beep using the Web Audio API.
 * Returns a stop function.
 */
function startAlarmSound() {
    if (!window.AudioContext && !window.webkitAudioContext) return () => {};
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    let stopped = false;

    const playBeep = () => {
        if (stopped) return;
        const oscillator = ctx.createOscillator();
        const gainNode = ctx.createGain();

        oscillator.connect(gainNode);
        gainNode.connect(ctx.destination);

        oscillator.type = 'sine';
        oscillator.frequency.setValueAtTime(880, ctx.currentTime);           // A5
        oscillator.frequency.setValueAtTime(1100, ctx.currentTime + 0.15);   // C#6
        oscillator.frequency.setValueAtTime(880, ctx.currentTime + 0.3);

        gainNode.gain.setValueAtTime(0.6, ctx.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.5);

        oscillator.start(ctx.currentTime);
        oscillator.stop(ctx.currentTime + 0.5);

        if (!stopped) {
            setTimeout(playBeep, 1200);
        }
    };

    playBeep();

    return () => {
        stopped = true;
        try { ctx.close(); } catch (_) { }
    };
}

/**
 * MedicineAlarm — Full-screen bilingual alarm modal (Telugu + English).
 *
 * Props:
 *   med       — medicine object { name, dosage, time } — null means hidden
 *   lang      — 'en' | 'te'
 *   onTaken   — called when user marks as taken
 *   onMissed  — called when user marks as missed
 *   onSnooze  — called when user snoozes (5 minutes)
 *   onClose   — called after any action (to clear alarm)
 */
const MedicineAlarm = ({ med, lang, onTaken, onMissed, onSnooze }) => {
    const stopSoundRef = useRef(null);

    // Start / stop alarm sound based on whether med is set
    useEffect(() => {
        if (med) {
            // Speak the alarm message in both English then Telugu
            if (window.speechSynthesis) {
                try {
                    window.speechSynthesis.cancel();
                } catch(e) {
                    console.warn(e);
                }
            }
            const speakAlarm = () => {
                if (!window.speechSynthesis) return;
                try {
                    const enMsg = new SpeechSynthesisUtterance(
                        `Medicine alarm! Time to take ${med.name || 'your medicine'}, ${med.dosage || ''}.`
                    );
                    enMsg.lang = 'en-US';
                    enMsg.rate = 0.95;

                    const teMsg = new SpeechSynthesisUtterance(
                        `మందు గంట! ${med.name || ''} వేసుకునే సమయం వచ్చింది. మోతాదు: ${med.dosage || ''}.`
                    );
                    teMsg.lang = 'te-IN';
                    teMsg.rate = 0.9;

                    window.speechSynthesis.speak(enMsg);
                    window.speechSynthesis.speak(teMsg);
                } catch(e) {
                    console.warn(e);
                }
            };

            speakAlarm();

            // Start beep loop
            try {
                stopSoundRef.current = startAlarmSound();
            } catch (e) {
                console.warn('AudioContext not available:', e);
            }
        }

        return () => {
            if (window.speechSynthesis) {
                try {
                    window.speechSynthesis.cancel();
                } catch(e) {}
            }
            if (stopSoundRef.current) {
                stopSoundRef.current();
                stopSoundRef.current = null;
            }
        };
    }, [med]);

    const stopAndDo = (action) => {
        if (window.speechSynthesis) {
            try { window.speechSynthesis.cancel(); } catch(e) {}
        }
        if (stopSoundRef.current) {
            stopSoundRef.current();
            stopSoundRef.current = null;
        }
        action();
    };

    if (!med) return null;

    const t = (key) => getTranslation(lang, key);

    return ReactDOM.createPortal(
        <AnimatePresence>
            {med && (
                <div className="fixed inset-0 z-[99999] flex items-center justify-center"
                    style={{ width: '100vw', height: '100vh', margin: 0, padding: 0 }}>
                    {/* Backdrop */}
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="absolute inset-0 bg-black/70 backdrop-blur-md"
                    />

                    {/* Modal Card */}
                    <motion.div
                        initial={{ opacity: 0, scale: 0.85, y: 40 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.85, y: 40 }}
                        transition={{ type: 'spring', stiffness: 300, damping: 24 }}
                        className="relative z-[100000] w-[92%] max-w-md rounded-3xl overflow-hidden shadow-2xl"
                        style={{
                            background: 'linear-gradient(135deg, #ffffff 0%, #e0f2fe 50%, #dbeafe 100%)',
                            border: '3px solid #3b82f6'
                        }}
                    >
                        {/* Pulsing top accent bar */}
                        <div
                            className="h-2 w-full animate-pulse"
                            style={{ background: 'linear-gradient(90deg, #3b82f6, #06b6d4, #3b82f6)' }}
                        />

                        <div className="p-7 flex flex-col items-center text-center">
                            {/* Ringing Bell Icon */}
                            <motion.div
                                animate={{ rotate: [0, -22, 22, -16, 16, -10, 10, 0] }}
                                transition={{ duration: 0.8, repeat: Infinity, repeatDelay: 0.8 }}
                                className="w-24 h-24 rounded-full flex items-center justify-center mb-5 shadow-lg"
                                style={{ background: 'linear-gradient(135deg, #3b82f6, #06b6d4)' }}
                            >
                                <Bell size={48} className="text-white drop-shadow-md" />
                            </motion.div>

                            {/* English Title */}
                            <h2 className="text-2xl font-black tracking-wide mb-1"
                                style={{ color: '#1e3a8a' }}>
                                🔔 {t('Medicine Alarm')}
                            </h2>

                            {/* Telugu Subtitle */}
                            <p className="text-lg font-semibold mb-5"
                                style={{ color: '#1d4ed8' }}>
                                మందు గంట 🔔
                            </p>

                            {/* Medicine Info Card */}
                            <div className="w-full rounded-2xl p-5 mb-6 text-left"
                                style={{
                                    background: 'linear-gradient(135deg, #eff6ff, #cffafe)',
                                    border: '1.5px solid #93c5fd'
                                }}>

                                {/* Medicine Name — both languages */}
                                <div className="flex items-center gap-3 mb-3">
                                    <div className="w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0"
                                        style={{ background: '#dbeafe' }}>
                                        <span className="text-xl">💊</span>
                                    </div>
                                    <div>
                                        <p className="text-xl font-black" style={{ color: '#1e3a8a' }}>
                                            {med.name}
                                        </p>
                                        <p className="text-sm font-semibold" style={{ color: '#64748b' }}>
                                            {med.name} {/* Same in both langs */}
                                        </p>
                                    </div>
                                </div>

                                {/* Dosage row */}
                                <div className="flex items-center gap-2 mb-2 pl-1">
                                    <span className="text-sm font-bold" style={{ color: '#475569' }}>
                                        {t('Dosage')} / మోతాదు:
                                    </span>
                                    <span className="text-sm font-black" style={{ color: '#1e40af' }}>
                                        {med.dosage}
                                    </span>
                                </div>

                                {/* Time row */}
                                <div className="flex items-center gap-2 pl-1">
                                    <Clock size={15} style={{ color: '#64748b' }} />
                                    <span className="text-sm font-bold" style={{ color: '#475569' }}>
                                        Time / సమయం:
                                    </span>
                                    <span className="text-sm font-black" style={{ color: '#1e40af' }}>
                                        {med.time}
                                    </span>
                                </div>
                            </div>

                            {/* Bilingual reminder text */}
                            <div className="mb-6 px-2">
                                <p className="text-base font-bold mb-1" style={{ color: '#1d4ed8' }}>
                                    {t('Time to take your medicine!')}
                                </p>
                                <p className="text-base font-bold" style={{ color: '#1d4ed8' }}>
                                    మందు వేసుకునే సమయం వచ్చింది!
                                </p>
                            </div>

                            {/* Action Buttons */}
                            <div className="w-full flex flex-col gap-3">
                                {/* Mark Taken */}
                                <motion.button
                                    whileHover={{ scale: 1.03 }}
                                    whileTap={{ scale: 0.97 }}
                                    onClick={() => stopAndDo(onTaken)}
                                    className="w-full py-4 rounded-2xl font-black text-lg text-white shadow-lg flex items-center justify-center gap-2 transition-all"
                                    style={{ background: 'linear-gradient(135deg, #22c55e, #16a34a)' }}
                                >
                                    <CheckCircle2 size={22} />
                                    <span>
                                        {t('Mark as Taken')}
                                        <span className="font-normal text-sm opacity-90 ml-2">
                                            / వేసుకున్నాను
                                        </span>
                                    </span>
                                </motion.button>

                                {/* Snooze */}
                                <motion.button
                                    whileHover={{ scale: 1.03 }}
                                    whileTap={{ scale: 0.97 }}
                                    onClick={() => stopAndDo(onSnooze)}
                                    className="w-full py-4 rounded-2xl font-black text-lg text-white shadow-lg flex items-center justify-center gap-2 transition-all"
                                    style={{ background: 'linear-gradient(135deg, #f59e0b, #d97706)' }}
                                >
                                    <AlarmClock size={22} />
                                    <span>
                                        {t('Snooze (5 min)')}
                                        <span className="font-normal text-sm opacity-90 ml-2">
                                            / వాయిదా వేయి
                                        </span>
                                    </span>
                                </motion.button>

                                {/* Mark Missed */}
                                <motion.button
                                    whileHover={{ scale: 1.03 }}
                                    whileTap={{ scale: 0.97 }}
                                    onClick={() => stopAndDo(onMissed)}
                                    className="w-full py-3 rounded-2xl font-bold text-base shadow flex items-center justify-center gap-2 transition-all"
                                    style={{
                                        background: 'rgba(239,68,68,0.1)',
                                        border: '1.5px solid rgba(239,68,68,0.4)',
                                        color: '#dc2626'
                                    }}
                                >
                                    <XCircle size={18} />
                                    <span>
                                        {t('Mark as Missed')}
                                        <span className="font-normal text-sm opacity-75 ml-2">
                                            / వేసుకోలేదు
                                        </span>
                                    </span>
                                </motion.button>
                            </div>
                        </div>
                    </motion.div>
                </div>
            )}
        </AnimatePresence>,
        document.body
    );
};

export default MedicineAlarm;
