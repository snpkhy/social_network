import { LucideIcon, ChevronRight } from 'lucide-react';

interface SettingsItemWithIconProps {
    icon: LucideIcon;
    label: string;
    onClick: () => void;
    value?: string;
    iconBgColor?: string;
    iconColor?: string;
}

export default function SettingsItemWithIcon({
    icon: Icon,
    label,
    onClick,
    value,
    iconBgColor = "bg-violet-100",
    iconColor = "text-violet-600"
}: SettingsItemWithIconProps) {
    return (
        <button 
            type="button"
            onClick={onClick}
            className="w-full flex items-center justify-between p-3 group hover:bg-white/50 transition-colors rounded-2xl -mx-3"
        >
            <div className="flex items-center gap-4">
                <div className={`flex items-center justify-center w-10 h-10 rounded-2xl ${iconBgColor} ${iconColor}`}>
                    <Icon className="w-5 h-5" />
                </div>
                <div className="font-semibold text-gray-900 text-left">
                    {label}
                </div>
            </div>
            
            <div className="flex items-center gap-2 text-gray-500">
                {value && (
                    <span className="text-sm">
                        {value}
                    </span>
                )}
                <ChevronRight className="w-5 h-5 text-gray-400 group-hover:text-violet-600 transition-colors" />
            </div>
        </button>
    );
}
