import {
  Camera,
  FolderOpen,
  PlayCircle,
  HelpCircle,
  Download,
  History,
  Settings,
  CheckCircle2,
} from 'lucide-react';
import { getStrings, type Lang } from '../lib/i18n';
import { Tip } from './Tip';

interface HeaderProps {
  lang: Lang;
  onChangeLang: (lang: Lang) => void;
  cameraLabel: string;
  cameraRes: string;
  isDemoMode: boolean;
  isCameraActive: boolean;
  saveFolderName: string | null;
  canInstallPwa: boolean;
  historyCount: number;
  onPickFolder: () => void;
  onOpenGuide: () => void;
  onStartTour: () => void;
  onInstallPwa: () => void;
  onOpenHistory: () => void;
  onOpenSettings: () => void;
}

export function Header({
  lang,
  onChangeLang,
  cameraLabel,
  cameraRes,
  isDemoMode,
  isCameraActive,
  saveFolderName,
  canInstallPwa,
  historyCount,
  onPickFolder,
  onOpenGuide,
  onStartTour,
  onInstallPwa,
  onOpenHistory,
  onOpenSettings,
}: HeaderProps) {
  const t = getStrings(lang);
  return (
    <header className="h-14 shrink-0 bg-white border-b border-[#E4E6E8] px-4 flex items-center justify-between gap-3 select-none">
      {/* Left: Brand & Live Hardware Status */}
      <div className="flex items-center gap-3 min-w-0">
        <div className="flex items-center gap-2.5 shrink-0" data-tour="brand">
          <div className="w-8 h-8 rounded-lg bg-[#14171A] flex items-center justify-center shadow-xs relative overflow-hidden">
            <div className="w-4 h-4 border-2 border-white/90 rounded-[3px] relative">
              <div className="absolute -left-1.5 -right-1.5 top-1/2 -translate-y-1/2 h-[2.5px] bg-[#D93829] rounded-full" />
            </div>
          </div>
          <div className="leading-tight">
            <div className="flex items-center gap-1.5">
              <span className="font-semibold text-[14px] tracking-tight text-[#14171A]">
                DeliScan Studio
              </span>
              <span className="text-[10px] font-mono-num font-semibold px-1.5 py-0.5 rounded bg-[#F2F3F4] text-[#4B5563] border border-[#E4E6E8]">
                GK222
              </span>
            </div>
            <div className="text-[11px] text-[#6B7280] hidden sm:block">
              {t.subtitle}
            </div>
          </div>
        </div>

        <div className="h-5 w-px bg-[#E4E6E8] hidden md:block" />

        {/* Live Hardware Pill */}
        <div
          className={`hidden md:flex items-center gap-2 px-2.5 py-1 rounded-full text-[11px] border ${
            isCameraActive
              ? 'bg-[#F0F9F4] border-[#C6E8D5] text-[#1E6B45]'
              : 'bg-[#F7F7F5] border-[#E4E6E8] text-[#6B7280]'
          }`}
        >
          <span
            className={`w-2 h-2 rounded-full ${
              isCameraActive ? 'bg-[#2F855A] animate-pulse' : 'bg-[#9CA3AF]'
            }`}
          />
          <Camera className="w-3.5 h-3.5 shrink-0" />
          <span className="font-medium truncate max-w-[160px]">
            {isDemoMode ? t.demoMat : cameraLabel || t.noCamera}
          </span>
          {cameraRes && (
            <span className="font-mono-num text-[10px] opacity-80 border-l border-current/20 pl-1.5">
              {cameraRes}
            </span>
          )}
        </div>
      </div>

      {/* Right: Folder, Guide Video, Tour, Install, History, Settings */}
      <div className="flex items-center gap-1.5 shrink-0">
        <Tip text={t.tips.saveFolder} placement="bottom">
          <button
            data-tour="save-folder"
            onClick={onPickFolder}
            className={`h-8 px-2.5 rounded-lg text-[12px] font-medium flex items-center gap-1.5 border transition-colors cursor-pointer ${
              saveFolderName
                ? 'bg-[#F0F9F4] border-[#B7E1CA] text-[#1E6B45] hover:bg-[#E4F4EB]'
                : 'bg-[#FFF5F4] border-[#F4C7C3] text-[#B82C20] hover:bg-[#FEEAE8]'
            }`}
          >
            {saveFolderName ? (
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
            ) : (
              <FolderOpen className="w-3.5 h-3.5 shrink-0" />
            )}
            <span className="max-w-[125px] truncate">
              {saveFolderName ? saveFolderName : t.selectSaveFolder}
            </span>
          </button>
        </Tip>

        <Tip text={t.tips.videoGuide} placement="bottom">
          <button
            data-tour="watch-guide"
            onClick={onOpenGuide}
            className="h-8 px-2.5 rounded-lg text-[12px] font-medium flex items-center gap-1.5 bg-white border border-[#E4E6E8] text-[#14171A] hover:bg-[#F7F7F5] transition-colors cursor-pointer"
          >
            <PlayCircle className="w-3.5 h-3.5 text-[#D93829]" />
            <span className="hidden lg:inline">{t.videoGuideDownload}</span>
            <span className="lg:hidden">{t.guideShort}</span>
          </button>
        </Tip>

        <Tip text={t.tips.tour} placement="bottom">
          <button
            onClick={onStartTour}
            className="h-8 px-2.5 rounded-lg text-[12px] font-medium flex items-center gap-1 bg-white border border-[#E4E6E8] text-[#4B5563] hover:text-[#14171A] hover:bg-[#F7F7F5] transition-colors cursor-pointer"
          >
            <HelpCircle className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{t.tour}</span>
          </button>
        </Tip>

        {/* EN | BM Language Switcher */}
        <Tip text={t.tips.langSwitch} placement="bottom">
          <div className="h-8 inline-flex items-center rounded-lg bg-[#F2F3F4] p-0.5 border border-[#E4E6E8] text-[11px] font-semibold">
            <button
              onClick={() => onChangeLang('en')}
              className={`px-2 h-full rounded-[6px] transition-colors cursor-pointer ${
                lang === 'en' ? 'bg-white text-[#14171A] shadow-2xs' : 'text-[#6B7280] hover:text-[#14171A]'
              }`}
            >
              EN
            </button>
            <button
              onClick={() => onChangeLang('bm')}
              className={`px-2 h-full rounded-[6px] transition-colors cursor-pointer ${
                lang === 'bm' ? 'bg-white text-[#14171A] shadow-2xs' : 'text-[#6B7280] hover:text-[#14171A]'
              }`}
            >
              BM
            </button>
          </div>
        </Tip>

        {canInstallPwa && (
          <button
            onClick={onInstallPwa}
            className="h-8 px-2.5 rounded-lg text-[12px] font-medium flex items-center gap-1.5 bg-[#14171A] text-white hover:bg-[#2A2F35] transition-colors cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span className="hidden xl:inline">{t.installApp}</span>
          </button>
        )}

        <Tip text={t.tips.history} placement="bottom">
          <button
            onClick={onOpenHistory}
            className="h-8 px-2.5 rounded-lg text-[12px] font-medium flex items-center gap-1.5 bg-white border border-[#E4E6E8] text-[#4B5563] hover:text-[#14171A] hover:bg-[#F7F7F5] transition-colors cursor-pointer relative"
          >
            <History className="w-3.5 h-3.5" />
            <span>{t.history}</span>
            {historyCount > 0 && (
              <span className="font-mono-num text-[10px] font-semibold px-1.5 py-0.2 rounded-full bg-[#14171A] text-white">
                {historyCount}
              </span>
            )}
          </button>
        </Tip>

        <Tip text={t.tips.settings} placement="bottom">
          <button
            onClick={onOpenSettings}
            className="h-8 px-2.5 rounded-lg text-[12px] font-medium flex items-center gap-1.5 bg-white border border-[#E4E6E8] text-[#4B5563] hover:text-[#14171A] hover:bg-[#F7F7F5] transition-colors cursor-pointer"
          >
            <Settings className="w-3.5 h-3.5" />
            <span>{t.settingsLabel}</span>
          </button>
        </Tip>
      </div>
    </header>
  );
}
