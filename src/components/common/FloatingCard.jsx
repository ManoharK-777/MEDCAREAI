import React from 'react';
import { motion } from 'framer-motion';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs) {
    return twMerge(clsx(inputs));
}

export const FloatingCard = ({ children, className, delay = 0, hoverGlow = false }) => {
    return (
        <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay }}
            className={cn(
                "glass-panel p-8 relative isolate animate-float",
                hoverGlow && "glass-panel-hover",
                className
            )}
        >
            {/* Optional decorative glow inside the card */}
            <div className="absolute inset-0 -z-10 bg-gradient-to-br from-white/20 to-transparent rounded-xl pointer-events-none" />
            {children}
        </motion.div>
    );
};
