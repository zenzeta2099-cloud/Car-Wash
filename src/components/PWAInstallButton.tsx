import { useState } from 'react';
import { Download, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  compact?: boolean;
  className?: string;
}

export function PWAInstallButton({ compact = false, className = '' }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  async function handleClick() {
    if (isInstallable) {
      await install();
    } else {
      setShowGuide(true);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className={`inline-flex items-center justify-center gap-2 rounded-lg font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
          compact
            ? 'px-3 py-1.5 text-xs bg-zinc-100 hover:bg-zinc-200 text-[#0A0A0C]'
            : 'w-full px-3.5 py-2.5 text-xs bg-[#0F0F12] hover:bg-zinc-800 text-white'
        } ${className}`}
      >
        <Download className="w-3.5 h-3.5 shrink-0" />
        <span>{compact ? 'Install App' : 'Install Evolution App'}</span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 bg-[#0F0F12]/50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Install Evolution App"
        >
          <div className="bg-white border border-zinc-200 rounded-2xl max-w-sm w-full p-6 shadow-xl">
            <div className="flex items-start justify-between gap-3 mb-4">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-lg bg-[#DC0600]/10 text-[#C80600] flex items-center justify-center shrink-0">
                  <Smartphone className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-display text-base font-semibold text-[#0A0A0C]">
                    Install Evolution App
                  </h3>
                  <p className="text-xs text-zinc-500">Runs standalone like a native app</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Close install guide"
                className="p-1 text-zinc-500 hover:text-[#0A0A0C] rounded-lg cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isIOS ? (
              <ol className="space-y-2.5 text-sm text-zinc-700 mb-5">
                <li>1. Tap the <strong>Share</strong> icon in Safari&apos;s toolbar.</li>
                <li>2. Scroll down and tap <strong>Add to Home Screen</strong>.</li>
                <li>3. Tap <strong>Add</strong> to launch Evolution full-screen.</li>
              </ol>
            ) : (
              <ol className="space-y-2.5 text-sm text-zinc-700 mb-5">
                <li>1. Open your browser menu (three dots) in Chrome, Edge, or Brave.</li>
                <li>2. Choose <strong>Install Evolution Car Care</strong> or <strong>Add to Home Screen</strong>.</li>
                <li>3. Launch from your home screen or dock with offline shell caching.</li>
              </ol>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="w-full py-2.5 text-sm font-semibold text-white bg-[#DC0600] hover:bg-[#B80500] rounded-lg transition-colors cursor-pointer"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </>
  );
}
