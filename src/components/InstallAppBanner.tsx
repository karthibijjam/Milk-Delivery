import React, { useEffect, useState } from 'react';
import { Download, Smartphone, X } from 'lucide-react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export const InstallAppBanner: React.FC = () => {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [dismissed, setDismissed] = useState(
    () => sessionStorage.getItem('bf_install_dismissed') === '1'
  );
  const [showManualHint, setShowManualHint] = useState(false);

  useEffect(() => {
    const standalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as { standalone?: boolean }).standalone === true;
    if (standalone) {
      setIsInstalled(true);
      return;
    }

    const onBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const onAppInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
    };

    window.addEventListener('beforeinstallprompt', onBeforeInstallPrompt);
    window.addEventListener('appinstalled', onAppInstalled);

    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstallPrompt);
      window.removeEventListener('appinstalled', onAppInstalled);
    };
  }, []);

  if (isInstalled || dismissed) return null;

  const isIos = /iphone|ipad|ipod/i.test(navigator.userAgent);

  const handleInstallClick = async () => {
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === 'accepted') {
        setIsInstalled(true);
      }
      setDeferredPrompt(null);
      return;
    }
    setShowManualHint((prev) => !prev);
  };

  return (
    <div className="bg-white rounded-2xl border border-emerald-200/90 p-3.5 shadow-sm space-y-2">
      <div className="flex items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center shrink-0">
            <Smartphone className="w-4.5 h-4.5 text-[#15803D]" />
          </div>
          <div className="min-w-0">
            <p className="text-[13.5px] font-bold text-slate-900 truncate">
              Install Bijjam Farms App
            </p>
            <p className="text-[11px] text-slate-500 truncate">
              {deferredPrompt
                ? 'One-tap install on your phone'
                : 'Add to Home Screen from Chrome'}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={handleInstallClick}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#15803D] hover:bg-[#166534] text-white text-[12px] font-bold cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Install</span>
          </button>
          <button
            type="button"
            onClick={() => {
              sessionStorage.setItem('bf_install_dismissed', '1');
              setDismissed(true);
            }}
            className="w-7 h-7 rounded-full bg-slate-100 flex items-center justify-center text-slate-400 cursor-pointer"
            aria-label="Dismiss install banner"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {showManualHint && (
        <div className="bg-emerald-50/80 border border-emerald-200/80 rounded-xl px-3 py-2 text-[11.5px] text-emerald-900">
          {isIos ? (
            <p>
              Tap the <strong>Share</strong> icon in Safari, then choose{' '}
              <strong>Add to Home Screen</strong>.
            </p>
          ) : (
            <p>
              In Chrome, tap the <strong>⋮ Menu</strong> (top right) and select{' '}
              <strong>Install app</strong> or <strong>Add to Home screen</strong>.
            </p>
          )}
        </div>
      )}
    </div>
  );
};
