import { ReactNode } from "react";

interface SettingsCardProps {
    title?: string;
    children: ReactNode;
}

export default function SettingsCard({ title, children }: SettingsCardProps) {
    return (
        <section className="mb-6">
            {title && (
                <h2 className="text-lg font-semibold text-violet-800 mb-3">{title}</h2>
            )}
            <div className="rounded-[28px] bg-white/70 border border-white/70 p-5 md:p-6 shadow-sm divide-y divide-gray-200/50">
                {children}
            </div>
        </section>
    );
}
