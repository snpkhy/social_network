import { Settings } from "lucide-react";

export default function HeaderForSettings() {
    return (
        <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-white/70 flex items-center justify-center shadow-sm">
                    <Settings className="w-5 h-5 text-violet-600" />
                </div>
                <h1 className="text-2xl md:text-3xl font-bold text-gray-900">Налаштування</h1>
            </div>
            <div className="w-11 h-11 rounded-full bg-linear-to-br from-violet-400 to-rose-400 flex items-center justify-center text-white font-semibold shadow-md">
                НВ
            </div>
        </div>
    );
}
