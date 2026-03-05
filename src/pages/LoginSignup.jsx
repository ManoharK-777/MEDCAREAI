import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { FloatingCard } from '../components/common/FloatingCard';
import { Button } from '../components/common/Button';
import { Input } from '../components/common/Input';
import { Lock, User } from 'lucide-react';
import { useAppStore } from '../store/useAppStore';

const LoginSignup = () => {
    const [activeTab, setActiveTab] = useState('login');
    const [username, setUsername] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState('');
    const [isAuthenticating, setIsAuthenticating] = useState(false);

    const navigate = useNavigate();
    const registerUser = useAppStore(state => state.registerUser);
    const loginUser = useAppStore(state => state.loginUser);
    const loginWithGoogle = useAppStore(state => state.loginWithGoogle);
    const setUserName = useAppStore(state => state.setUserName);

    const handleAction = async (e) => {
        e.preventDefault();
        setError('');
        setIsAuthenticating(true);

        try {
            if (activeTab === 'signup') {
                const result = await registerUser(username, password);
                if (result.success) {
                    navigate('/role-select');
                } else {
                    setError(result.message);
                }
            } else {
                const result = await loginUser(username, password);
                if (result.success) {
                    navigate('/role-select');
                } else {
                    setError(result.message);
                }
            }
        } finally {
            setIsAuthenticating(false);
        }
    };

    const handleGoogleAuth = async () => {
        setError('');
        setIsAuthenticating(true);
        try {
            const result = await loginWithGoogle();
            if (result.success) {
                navigate('/role-select');
            } else {
                setError(result.message);
            }
        } finally {
            setIsAuthenticating(false);
        }
    };

    return (
        <div className="flex items-center justify-center min-h-screen min-w-[100vw] m-0 p-4 bg-gradient-to-br from-primary to-background relative overflow-hidden box-border">
            {/* Expansive Decorative Elements for Full Screen Effect */}
            <div className="absolute top-[-10%] left-[-10%] w-[50vw] h-[50vw] bg-white/20 rounded-full blur-[100px] animate-pulse"></div>
            <div className="absolute bottom-[-10%] right-[-10%] w-[60vw] h-[60vw] bg-primary/30 rounded-full blur-[120px] animate-float"></div>

            <FloatingCard className="w-full max-w-[500px] z-10" hoverGlow={false}>
                <div className="text-center mb-10">
                    <h1 className="text-5xl font-extrabold text-primary_dark mb-3 tracking-tight drop-shadow-md">💊 MediCare</h1>
                    <p className="text-lg text-text_secondary font-medium">Smart Medicine Reminder</p>
                </div>

                {/* Pill Tab Switcher */}
                <div className="flex bg-surface rounded-full p-1.5 mb-8 shadow-inner border border-white/20 relative">
                    <div className="flex-1 relative z-10">
                        <button
                            type="button"
                            className={`w-full py-3 rounded-full text-base font-semibold transition-colors ${activeTab === 'login' ? 'text-primary' : 'text-text_secondary hover:text-text_primary'}`}
                            onClick={() => { setActiveTab('login'); setError(''); }}
                        >
                            Login
                        </button>
                    </div>
                    <div className="flex-1 relative z-10">
                        <button
                            type="button"
                            className={`w-full py-3 rounded-full text-base font-semibold transition-colors ${activeTab === 'signup' ? 'text-primary' : 'text-text_secondary hover:text-text_primary'}`}
                            onClick={() => { setActiveTab('signup'); setError(''); }}
                        >
                            Signup
                        </button>
                    </div>
                    {/* Animated Background Pill */}
                    <motion.div
                        className="absolute top-1.5 bottom-1.5 w-[calc(50%-6px)] bg-white rounded-full shadow-md shadow-glow"
                        initial={false}
                        animate={{ left: activeTab === 'login' ? '6px' : 'calc(50% + 0px)' }}
                        transition={{ type: "spring", stiffness: 300, damping: 30 }}
                    />
                </div>

                <form onSubmit={handleAction} className="flex flex-col gap-6">
                    {error && (
                        <div className="bg-alert/10 border border-alert/30 text-alert px-4 py-2 rounded-xl text-sm font-medium text-center">
                            {error}
                        </div>
                    )}

                    <Input
                        label="Username"
                        value={username}
                        onChange={(e) => { setUsername(e.target.value); setError(''); }}
                        placeholder="Enter your username"
                        type="text"
                        icon={User}
                        required
                    />

                    <Input
                        label="Password"
                        value={password}
                        onChange={(e) => { setPassword(e.target.value); setError(''); }}
                        placeholder="Enter your password"
                        type="password"
                        icon={Lock}
                        required
                        minLength={6}
                    />

                    <div className="mt-4 flex flex-col gap-4">
                        <Button disabled={isAuthenticating} type="submit" fullWidth className="py-4 text-lg">
                            {isAuthenticating ? 'Authenticating...' : (activeTab === 'login' ? 'Login' : 'Create Account')}
                        </Button>

                        <div className="relative flex items-center py-2">
                            <div className="flex-grow border-t border-white/40"></div>
                            <span className="flex-shrink-0 mx-4 text-text_secondary text-sm font-medium">OR</span>
                            <div className="flex-grow border-t border-white/40"></div>
                        </div>

                        <Button
                            disabled={isAuthenticating}
                            type="button"
                            onClick={handleGoogleAuth}
                            fullWidth
                            className="bg-white text-primary_dark font-bold hover:bg-gray-50 border-2 border-white/60 shadow-lg py-4 text-lg transition-all"
                        >
                            <div className="flex flex-row items-center justify-center gap-3">
                                {/* Google Logo SVG */}
                                <svg className="w-6 h-6 shrink-0" viewBox="0 0 24 24">
                                    <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4" />
                                    <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
                                    <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" />
                                    <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
                                    <path d="M1 1h22v22H1z" fill="none" />
                                </svg>
                                <span>Continue with Google</span>
                            </div>
                        </Button>
                    </div>
                </form>
            </FloatingCard>
        </div>
    );
};

export default LoginSignup;
