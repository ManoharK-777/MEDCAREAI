import React from 'react';
import { cn } from './FloatingCard'; // Reusing cn utility

export const GlassCard = ({ children, className, onClick }) => {
    return (
        <div
            onClick={onClick}
            className={cn(
                "bg-white/20 backdrop-blur-md border border-white/30 shadow-card rounded-2xl p-6",
                onClick && "cursor-pointer transition-all duration-300 hover:-translate-y-1 hover:shadow-elevated hover:shadow-glow",
                className
            )}
        >
            {children}
        </div>
    );
};
