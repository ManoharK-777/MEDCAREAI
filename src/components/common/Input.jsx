import React from 'react';
import { cn } from './FloatingCard';

export const Input = React.forwardRef(({
    label,
    icon: Icon,
    error,
    className,
    fullWidth = true,
    ...props
}, ref) => {
    return (
        <div className={cn("flex flex-col gap-1.5", fullWidth && "w-full", className)}>
            {label && (
                <label className="text-sm font-medium text-text_secondary ml-1">
                    {label}
                </label>
            )}
            <div className="relative flex items-center">
                {Icon && (
                    <div className="absolute left-4 text-primary">
                        <Icon size={20} />
                    </div>
                )}
                <input
                    ref={ref}
                    className={cn(
                        "w-full bg-white/40 border border-white/50 text-text_primary placeholder:text-text_secondary/70 rounded-xl px-4 py-3 outline-none transition-all duration-300 focus:bg-white/60 focus:border-primary focus:shadow-glow",
                        Icon && "pl-11"
                    )}
                    {...props}
                />
            </div>
            {error && <span className="text-xs text-alert ml-1">{error}</span>}
        </div>
    );
});

Input.displayName = 'Input';
