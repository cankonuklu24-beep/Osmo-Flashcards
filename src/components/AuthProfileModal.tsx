import { useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { LogOut, Mail, Moon, Settings, Sun, X } from 'lucide-react';
import type {
  PrivacySettings,
  ThemeMode,
  UiLanguage,
  UserProfile,
} from '../types/vocab';
import { t } from '../lib/i18n';
import { cloudEnabled, signInWithEmail, signInWithGoogle, signOut } from '../lib/cloud';

interface AuthProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
  profile: UserProfile;
  uiLang: UiLanguage;
  theme: ThemeMode;
  localProfiles: UserProfile[];
  onSwitchLocalProfile: (userId: string) => void;
  onCreateLocalProfile: (username: string, displayName: string) => void;
  onUpdatePreferences: (updates: {
    display_name: string;
    ui_language: UiLanguage;
    theme: ThemeMode;
    privacy_settings: PrivacySettings;
  }) => Promise<void>;
  onOpenAdmin?: () => void;
  onOpenSettings?: () => void;
  session?: Session | null;
}

export function AuthProfileModal({
  isOpen,
  onClose,
  profile,
  uiLang,
  theme,
  localProfiles,
  onSwitchLocalProfile,
  onCreateLocalProfile,
  onUpdatePreferences,
  onOpenAdmin,
  onOpenSettings,
  session = null,
}: AuthProfileModalProps) {
  const [email, setEmail] = useState('');
  const [authMsg, setAuthMsg] = useState<string | null>(null);
  const [authBusy, setAuthBusy] = useState(false);
  const [displayName, setDisplayName] = useState(profile.display_name);
  const [privacy, setPrivacy] = useState<PrivacySettings>(profile.privacy_settings);
  const [localUsername, setLocalUsername] = useState('');
  const [localDisplayName, setLocalDisplayName] = useState('');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSavePrefs = async () => {
    await onUpdatePreferences({
      display_name: displayName.trim() || profile.display_name,
      ui_language: uiLang,
      theme,
      privacy_settings: privacy,
    });
    setStatusMsg(t(uiLang, 'Preferences saved.', 'Tercihler kaydedildi.'));
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label={t(uiLang, 'Account and Preferences', 'Hesap ve Tercihler')}
    >
      <div className="va-modal max-h-[90vh] w-full max-w-xl overflow-y-auto p-6 shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-100 pb-4 dark:border-slate-800">
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">
              {t(uiLang, 'Your account', 'Hesabın')}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {session
                ? t(uiLang, 'Progress syncs to your account', 'İlerlemen hesabına eşitlenir')
                : t(uiLang, 'Saved on this device', 'Bu cihazda kayıtlı')}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            aria-label={t(uiLang, 'Close', 'Kapat')}
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-5 space-y-6">
          {/* Optional account */}
          <div className="va-inset space-y-3 p-4">
            {!cloudEnabled ? (
              <p className="text-sm text-slate-600 dark:text-slate-300">
                {t(
                  uiLang,
                  'You’re studying as a guest — no account needed. Accounts for syncing between devices and publishing decks are coming soon.',
                  'Misafir olarak çalışıyorsun — hesap gerekmiyor. Cihazlar arası eşitleme ve deste yayınlamak için hesaplar yakında geliyor.',
                )}
              </p>
            ) : session ? (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm text-slate-700 dark:text-slate-200">
                  {t(uiLang, 'Signed in as', 'Giriş yapıldı:')}{' '}
                  <strong>{session.user.email}</strong>
                </p>
                <button
                  type="button"
                  onClick={() => void signOut()}
                  className="va-btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold cursor-pointer"
                >
                  <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                  {t(uiLang, 'Sign out', 'Çıkış yap')}
                </button>
              </div>
            ) : (
              <>
                <p className="text-sm text-slate-600 dark:text-slate-300">
                  {t(
                    uiLang,
                    'An account is optional. Sign in to keep your progress on every device and to publish your own decks.',
                    'Hesap isteğe bağlı. İlerlemeni her cihazda görmek ve kendi destelerini yayınlamak için giriş yap.',
                  )}
                </p>
                <form
                  className="flex gap-2"
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (!email.includes('@')) return;
                    setAuthBusy(true);
                    try {
                      await signInWithEmail(email.trim());
                      setAuthMsg(t(uiLang, 'Check your inbox for a sign-in link.', 'Giriş bağlantısı için e-postanı kontrol et.'));
                    } catch (err) {
                      setAuthMsg((err as Error).message);
                    } finally {
                      setAuthBusy(false);
                    }
                  }}
                >
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder={t(uiLang, 'you@example.com', 'sen@ornek.com')}
                    className="va-input min-w-0 flex-1 px-3 py-2 text-sm"
                    autoComplete="email"
                  />
                  <button
                    type="submit"
                    disabled={authBusy}
                    className="va-btn-primary inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold disabled:opacity-50 cursor-pointer"
                  >
                    <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                    {t(uiLang, 'Email me a link', 'Bağlantı gönder')}
                  </button>
                </form>
                <button
                  type="button"
                  onClick={() => void signInWithGoogle().catch((err: Error) => setAuthMsg(err.message))}
                  className="va-btn-secondary w-full px-3 py-2 text-xs font-semibold cursor-pointer"
                >
                  {t(uiLang, 'Continue with Google', 'Google ile devam et')}
                </button>
                {authMsg && <p className="text-xs text-slate-600 dark:text-slate-300">{authMsg}</p>}
              </>
            )}
          </div>

          {/* Display Language & Light/Dark Theme */}
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <span className="block text-xs font-semibold text-slate-600 dark:text-slate-400">
                {t(uiLang, 'Interface Language', 'Arayüz Dili')}
              </span>
              <div className="mt-1.5 flex rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
                {(['en', 'tr'] as UiLanguage[]).map((lang) => (
                  <button
                    key={lang}
                    type="button"
                    onClick={() =>
                      void onUpdatePreferences({
                        display_name: displayName,
                        ui_language: lang,
                        theme,
                        privacy_settings: privacy,
                      })
                    }
                    className={`flex-1 rounded-md py-1.5 text-xs font-semibold cursor-pointer ${
                      uiLang === lang
                        ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-950 dark:text-slate-100'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {lang === 'en' ? 'English' : 'Türkçe'}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <span className="block text-xs font-semibold text-slate-600 dark:text-slate-400">
                {t(uiLang, 'Appearance Theme', 'Görünüm Teması')}
              </span>
              <div className="mt-1.5 flex rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
                <button
                  type="button"
                  onClick={() =>
                    void onUpdatePreferences({
                      display_name: displayName,
                      ui_language: uiLang,
                      theme: 'light',
                      privacy_settings: privacy,
                    })
                  }
                  className={`flex flex-1 items-center justify-center gap-1.5 rounded-md py-1.5 text-xs font-semibold cursor-pointer ${
                    theme === 'light'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  <Sun className="h-3.5 w-3.5" aria-hidden="true" />
                  {t(uiLang, 'Light', 'Açık')}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    void onUpdatePreferences({
                      display_name: displayName,
                      ui_language: uiLang,
                      theme: 'dark',
                      privacy_settings: privacy,
                    })
                  }
                  className={`flex flex-1 items-center justify-center gap-1.5 rounded-md py-1.5 text-xs font-semibold cursor-pointer ${
                    theme === 'dark'
                      ? 'bg-slate-950 text-slate-100 shadow-sm'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  <Moon className="h-3.5 w-3.5" aria-hidden="true" />
                  {t(uiLang, 'Dark', 'Koyu')}
                </button>
              </div>
            </div>
          </div>

          {/* Local Browser Profiles Switcher */}
          <div className="va-inset p-4 space-y-3">
            <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              {t(uiLang, 'Profiles on this device', 'Bu cihazdaki profiller')}
            </div>
            <div className="flex flex-wrap gap-2">
              {localProfiles.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => onSwitchLocalProfile(p.id)}
                  className={`px-3 py-1.5 text-xs font-semibold cursor-pointer va-radius-sm ${
                    p.id === profile.id
                      ? 'va-btn-primary'
                      : 'va-btn-secondary'
                  }`}
                >
                  @{p.username} ({p.role})
                </button>
              ))}
            </div>
            <div className="flex gap-2 pt-1">
              <input
                value={localUsername}
                onChange={(e) => setLocalUsername(e.target.value)}
                placeholder={t(uiLang, 'New local username', 'Yeni yerel kullanıcı adı')}
                className="va-input min-w-0 flex-1 px-2.5 py-1.5 text-xs"
              />
              <input
                value={localDisplayName}
                onChange={(e) => setLocalDisplayName(e.target.value)}
                placeholder={t(uiLang, 'Display name', 'Görünen ad')}
                className="va-input min-w-0 flex-1 px-2.5 py-1.5 text-xs"
              />
              <button
                type="button"
                onClick={() => {
                  if (localUsername.trim().length >= 3) {
                    onCreateLocalProfile(
                      localUsername.trim(),
                      localDisplayName.trim() || localUsername.trim(),
                    );
                    setLocalUsername('');
                    setLocalDisplayName('');
                  }
                }}
                className="va-btn-primary px-3 py-1.5 text-xs font-semibold cursor-pointer"
              >
                {t(uiLang, 'Add', 'Ekle')}
              </button>
            </div>
          </div>

          {/* Profile Display Name & Privacy Controls */}
          <div className="space-y-3 border-t border-slate-100 pt-4 dark:border-slate-800">
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              {t(uiLang, 'Profile & Privacy Controls', 'Profil ve Gizlilik Ayarları')}
            </h3>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400">
                  {t(uiLang, 'Display Name', 'Görünen Ad')}
                </label>
                <input
                  type="text"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="va-input mt-1 w-full px-3 py-1.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400">
                  {t(uiLang, 'Profile Visibility', 'Profil Görünürlüğü')}
                </label>
                <select
                  value={privacy.profile_visibility}
                  onChange={(e) =>
                    setPrivacy({
                      ...privacy,
                      profile_visibility: e.target.value as PrivacySettings['profile_visibility'],
                    })
                  }
                  className="va-input mt-1 w-full px-3 py-1.5 text-sm"
                >
                  <option value="friends">{t(uiLang, 'Friends Only', 'Yalnızca Arkadaşlar')}</option>
                  <option value="public">{t(uiLang, 'Public Learners', 'Tüm Öğrenciler')}</option>
                  <option value="private">{t(uiLang, 'Private (Only Me)', 'Gizli (Yalnızca Ben)')}</option>
                </select>
              </div>
            </div>

            <div className="space-y-2 text-xs text-slate-700 dark:text-slate-300">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={privacy.show_on_leaderboard}
                  onChange={(e) => setPrivacy({ ...privacy, show_on_leaderboard: e.target.checked })}
                  className="h-4 w-4 va-range"
                />
                {t(uiLang, 'Appear on global leaderboards', 'Genel liderlik tablosunda görün')}
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={privacy.show_streak_to_friends}
                  onChange={(e) => setPrivacy({ ...privacy, show_streak_to_friends: e.target.checked })}
                  className="h-4 w-4 va-range"
                />
                {t(uiLang, 'Show streak count to friends', 'Arkadaşlara seri sayısını göster')}
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={privacy.allow_friend_requests}
                  onChange={(e) => setPrivacy({ ...privacy, allow_friend_requests: e.target.checked })}
                  className="h-4 w-4 va-range"
                />
                {t(uiLang, 'Allow incoming friend requests & invite joins', 'Gelen arkadaşlık isteklerine izin ver')}
              </label>
            </div>

            {statusMsg && <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">{statusMsg}</p>}

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
              <div className="flex flex-wrap items-center gap-2">
                {profile.role === 'owner' && onOpenAdmin && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenAdmin();
                    }}
                    className="va-btn-secondary px-3.5 py-2 text-xs font-semibold cursor-pointer"
                  >
                    {t(uiLang, 'Open Vocabulary Admin', 'Kelime Yönetimi (Admin)')}
                  </button>
                )}
                {onOpenSettings && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenSettings();
                    }}
                    className="va-btn-secondary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold cursor-pointer"
                  >
                    <Settings className="h-3.5 w-3.5" aria-hidden="true" />
                    {t(uiLang, 'Theme & Fonts', 'Tema ve Yazı Tipleri')}
                  </button>
                )}
              </div>
              <button
                type="button"
                onClick={() => void handleSavePrefs()}
                className="va-btn-primary px-4 py-2 text-xs font-semibold cursor-pointer"
              >
                {t(uiLang, 'Save Preferences', 'Tercihleri Kaydet')}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
