import React, { useState } from 'react';
import { ref, get, set as firebaseSet, onValue } from 'firebase/database';
import { database } from '../lib/firebase';
import { useNavigate } from 'react-router-dom';
import { useAppStore } from '../store/useAppStore';
import { FloatingCard } from '../components/common/FloatingCard';
import { Button } from '../components/common/Button';
import { Input } from '../components/common/Input';
import { ArrowLeft } from 'lucide-react';
import { LanguageToggle } from '../components/common/Navigation';
import { getTranslation } from '../utils/i18n';

const RoleSelection = () => {
    const navigate = useNavigate();
    const setUserRole = useAppStore(state => state.setUserRole);
    const lang = useAppStore(state => state.language);
    const setPairingCode = useAppStore(state => state.setPairingCode);

    const [isWaitingForConsumer, setIsWaitingForConsumer] = useState(false);
    const [isEnteringCode, setIsEnteringCode] = useState(false);
    const [pairingCode, setCodeInput] = useState('');
    const [isChecking, setIsChecking] = useState(false);

    const generatePairingCode = () => {
        return Math.floor(100000 + Math.random() * 900000).toString();
    };

    const handleSelectMentee = async () => {
        setIsWaitingForConsumer(true);
        // Generate a 6-digit random code locally.
        const code = Math.floor(100000 + Math.random() * 900000).toString();

        try {
            // Write the physical base node so Consumers can verify it
            const pairingRef = ref(database, `pairings/${code}`);
            await firebaseSet(pairingRef, { createdAt: Date.now(), status: 'waiting' });

            setPairingCode(code); // Update global store
            setCodeInput(code);   // Update local state to show in UI

            // Don't navigate yet, wait for consumer
            const statusRef = ref(database, `pairings/${code}/status`);
            onValue(statusRef, (snapshot) => {
                if (snapshot.val() === 'connected') {
                    setIsWaitingForConsumer(false);
                    setUserRole('mentee');
                    navigate('/dashboard/mentee');
                }
            });
        } catch (error) {
            console.error("Failed to generate code:", error);
            alert("Failed to connect to database. Please check your internet connection.");
            setIsWaitingForConsumer(false);
        }
    };

    const handleSelectConsumer = () => {
        setIsEnteringCode(true); // show the code input instead of navigating immediately
    };

    const handleConsumerSubmitCode = async () => {
        const cleanedCode = pairingCode.trim();
        if (cleanedCode.length !== 6) return alert("Code must be 6 digits.");

        setIsChecking(true);
        try {
            const pairingRef = ref(database, `pairings/${cleanedCode}`);
            const snapshot = await get(pairingRef);

            if (snapshot.exists()) {
                const data = snapshot.val();
                if (data.status === 'connected') {
                    alert("This pairing code is already in use by another Consumer.");
                    return;
                }

                // Update status to connected so the Mentee listener triggers
                await firebaseSet(ref(database, `pairings/${cleanedCode}/status`), 'connected');

                setPairingCode(cleanedCode);
                setUserRole('consumer');
                navigate('/dashboard/consumer');
            } else {
                alert("Invalid Pairing Code. Please check with your Caregiver.");
            }
        } catch (error) {
            console.error(error);
            alert("Connection error. Try again.");
        } finally {
            setIsChecking(false);
        }
    };

    return (
        <div className="min-h-screen bg-gradient-to-br from-background to-primary/20 flex flex-col items-center justify-center p-4 relative">
            <div className="text-center mb-10">
                <h1 className="text-4xl font-bold text-primary_dark mb-3 drop-shadow-sm">{getTranslation(lang, 'Who Are You?')}</h1>
                <p className="text-xl text-text_secondary font-medium">{getTranslation(lang, 'Select your role')}</p>
            </div>

            {isWaitingForConsumer ? (
                <div className="w-full max-w-md">
                    <FloatingCard delay={0.1} className="p-8 text-center flex flex-col items-center">
                        <button onClick={() => { setIsWaitingForConsumer(false); setPairingCode(''); }} className="self-start text-action hover:text-primary_dark mb-4 flex items-center gap-1 font-bold"><ArrowLeft size={16} /> Cancel</button>
                        <h2 className="text-2xl font-bold text-primary_dark mb-4">Your Pairing Code</h2>
                        <div className="bg-white/60 backdrop-blur-md px-8 py-4 rounded-xl border-2 border-primary/30 shadow-inner mb-6">
                            <span className="text-4xl font-mono font-bold text-primary_dark tracking-[0.2em]">{pairingCode}</span>
                        </div>
                        <p className="text-text_secondary mb-6 flex flex-col items-center gap-3">
                            <span>Share this 6-digit code with your Consumer.</span>
                            <span className="flex items-center gap-2 text-action font-medium">
                                <div className="w-4 h-4 border-2 border-action border-t-transparent rounded-full animate-spin"></div>
                                Waiting for them to connect...
                            </span>
                        </p>
                    </FloatingCard>
                </div>
            ) : isEnteringCode ? (
                <div className="w-full max-w-md">
                    <FloatingCard delay={0.1} className="p-8 text-center flex flex-col items-center">
                        <button onClick={() => setIsEnteringCode(false)} className="self-start text-action hover:text-primary_dark mb-4 flex items-center gap-1 font-bold"><ArrowLeft size={16} /> Back</button>
                        <h2 className="text-2xl font-bold text-primary_dark mb-2">Enter Pairing Code</h2>
                        <p className="text-text_secondary mb-6">Ask your Caregiver for their 6-digit connection code.</p>

                        <Input
                            label="6-Digit Code"
                            type="text"
                            placeholder="e.g. 582910"
                            value={pairingCode}
                            onChange={e => setCodeInput(e.target.value)}
                            className="text-center text-lg tracking-widest font-mono"
                            maxLength={6}
                        />

                        <Button disabled={isChecking} onClick={handleConsumerSubmitCode} className="mt-6 w-full py-4 text-lg">
                            {isChecking ? "Checking..." : "Connect to Caregiver"}
                        </Button>
                    </FloatingCard>
                </div>
            ) : (
                <div className="flex flex-col md:flex-row gap-8 w-full max-w-4xl justify-center">
                    {/* Mentee Card */}
                    <FloatingCard
                        className="flex-1 cursor-pointer"
                        hoverGlow={true}
                        delay={0.1}
                    >
                        <div onClick={handleSelectMentee} className="flex flex-col items-center text-center h-full">
                            <div className="text-6xl mb-4 bg-white/40 w-24 h-24 rounded-full flex items-center justify-center shadow-inner">
                                👨‍⚕️
                            </div>
                            <h2 className="text-2xl font-bold text-primary_dark mb-1">{getTranslation(lang, 'Mentee')}</h2>
                            <p className="text-sm text-action font-semibold mb-3">{getTranslation(lang, 'Caregiver')}</p>
                        </div>
                    </FloatingCard>

                    {/* Consumer Card */}
                    <FloatingCard
                        className="flex-1 cursor-pointer"
                        hoverGlow={true}
                        delay={0.3}
                    >
                        <div onClick={handleSelectConsumer} className="flex flex-col items-center text-center h-full">
                            <div className="text-6xl mb-4 bg-white/40 w-24 h-24 rounded-full flex items-center justify-center shadow-inner pt-2">
                                <span className="block transform translate-y-[-4px]">👴</span>
                            </div>
                            <h2 className="text-2xl font-bold text-primary_dark mb-1">{getTranslation(lang, 'Consumer')}</h2>
                            <p className="text-sm text-action font-semibold mb-3">{getTranslation(lang, 'Patient')}</p>
                        </div>
                    </FloatingCard>
                </div>
            )}

            <LanguageToggle />
        </div>
    );
};

export default RoleSelection;
