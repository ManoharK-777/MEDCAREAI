import React from 'react';
import { motion } from 'framer-motion';
import { cn } from './FloatingCard';

export const Button = ({
    children,
    variant = 'primary',
    fullWidth = false,
    className,
    onClick,
    type = 'button'
}) => {
    const baseStyles = "relative overflow-hidden font-semibold rounded-xl py-3 px-6 transition-all duration-300 hover:shadow-glow hover:-translate-y-1 active:translate-y-0 active:scale-95";

    const variants = {
        primary: "bg-gradient-to-r from-primary to-action text-white",
        secondary: "bg-surface border border-white/40 text-text_primary hover:bg-white/40",
        outline: "border-2 border-action text-action hover:bg-action/10",
    };

    return (
        <motion.button
            type={type}
            whileTap={{ scale: 0.95 }}
            onClick={onClick}
            className={cn(
                baseStyles,
                variants[variant],
                fullWidth && "w-full",
                className
            )}
        >
            {/* Ripple effect can be added here or via Framer Motion, but basic scale is often enough for "ripple" feel */}
            <span className="relative z-10">{children}</span>
        </motion.button>
    );
};
