import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useAppStore } from '../../store/useAppStore';
import { LogOut, ArrowLeftRight, Languages, Wifi, WifiOff } from 'lucide-react';
import { getTranslation } from '../../utils/i18n';

export const TopNavigation = () => {
    const navigate = useNavigate();
    const logout = useAppStore(state => state.logout);
    const lang = useAppStore(state => state.language);
    const userName = useAppStore(state => state.userName);
    const isConnected = useAppStore(state => state.isConnected);
    const disconnectPairing = useAppStore(state => state.disconnectPairing);
    const connectPairing = useAppStore(state => state.setUserRole); // Reusing to just set true connected for mock
    const userRole = useAppStore(state => state.userRole);

    const handleLogout = () => {
        logout();
        navigate('/');
    };

    const toggleConnection = () => {
        if (isConnected) {
            disconnectPairing();
        } else {
            connectPairing(userRole); // Simply reconnect the current role
        }
    };

    const handleSwitchRole = () => {
        navigate('/role-select');
    };

    return (
        <div className="w-full bg-white/40 backdrop-blur-md border-b border-white/40 shadow-sm sticky top-0 z-50">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                <div className="flex justify-between items-center h-16">
                    <div className="flex-shrink-0 flex items-center gap-4">
                        <div className="flex items-center gap-2">
                            <span className="text-2xl drop-shadow-sm">💊</span>
                            <span className="font-bold text-xl text-primary_dark hidden sm:block">MediCare</span>
                        </div>
                        {/* Connection Indicator */}
                        {userRole && (
                            <div className={`hidden md:flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold ring-1 ${isConnected ? 'bg-success/10 text-success ring-success/30' : 'bg-alert/10 text-alert ring-alert/30'}`}>
                                <div className={`w-2 h-2 rounded-full ${isConnected ? 'bg-success animate-pulse' : 'bg-alert'}`}></div>
                                {isConnected ? getTranslation(lang, 'Connected') : getTranslation(lang, 'Disconnected')}
                            </div>
                        )}
                    </div>

                    <div className="flex items-center gap-4">
                        <span className="text-sm font-semibold text-text_secondary hidden lg:block">
                            {userName ? `${getTranslation(lang, 'Hello')}, ${userName}` : ''}
                        </span>

                        <button
                            onClick={toggleConnection}
                            className={`flex items-center gap-2 px-4 py-2 rounded-full font-medium text-sm shadow-sm transition-all border ${isConnected
                                ? 'bg-alert/10 text-alert hover:bg-alert hover:text-white border-transparent'
                                : 'bg-success/10 text-success hover:bg-success hover:text-white border-transparent'
                                }`}
                        >
                            {isConnected ? <WifiOff size={16} /> : <Wifi size={16} />}
                            <span className="hidden sm:inline">
                                {isConnected ? getTranslation(lang, 'Disconnect') : getTranslation(lang, 'Connect')}
                            </span>
                        </button>

                        <button
                            onClick={handleSwitchRole}
                            className="flex items-center gap-2 px-4 py-2 rounded-full bg-white/50 text-action hover:bg-white border border-transparent hover:border-action/30 transition-all font-medium text-sm shadow-sm"
                        >
                            <ArrowLeftRight size={16} />
                            <span className="hidden sm:inline">{getTranslation(lang, 'Switch Role')}</span>
                        </button>

                        <button
                            onClick={handleLogout}
                            className="flex items-center gap-2 px-4 py-2 rounded-full bg-alert/10 text-alert hover:bg-alert hover:text-white border border-transparent transition-all font-medium text-sm shadow-sm"
                        >
                            <LogOut size={16} />
                            <span className="hidden sm:inline">{getTranslation(lang, 'Logout')}</span>
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};

export const LanguageToggle = () => {
    const lang = useAppStore(state => state.language);
    const setLanguage = useAppStore(state => state.setLanguage);

    const toggleLanguage = () => {
        setLanguage(lang === 'en' ? 'te' : 'en');
    };

    return (
        <button
            onClick={toggleLanguage}
            className="fixed bottom-6 left-6 z-50 flex items-center gap-2 bg-gradient-to-r from-primary_dark to-action text-white px-4 py-3 rounded-full shadow-elevated hover:shadow-glow hover:-translate-y-1 transition-all active:translate-y-0"
        >
            <Languages size={20} />
            <span className="font-bold">{lang === 'en' ? 'తెలుగు' : 'English'}</span>
        </button>
    );
};
