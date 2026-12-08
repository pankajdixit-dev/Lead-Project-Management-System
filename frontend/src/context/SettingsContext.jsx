import { createContext, useCallback, useEffect, useRef, useState } from 'react';
import { useAuth } from '../hooks/useAuth';
import settingsService from '../services/settingsService';
import { DEFAULT_DATE_FORMAT, setDisplayDateFormat } from '../utils/formatters';

const DEFAULT_SETTINGS = {
  companyName: 'Lead & Project Management System',
  companyEmail: null,
  companyPhone: null,
  companyAddress: null,
  hasCompanyLogo: false,
  currencyCode: 'INR',
  currencySymbol: '₹',
  currencyLocale: 'en-IN',
  dateFormat: DEFAULT_DATE_FORMAT,
  notificationsEnabled: true,
  reminderWindowDays: 3,
  schedulerIntervalMinutes: 15,
  enableLeadUpcomingReminders: true,
  enableLeadOverdueReminders: true,
  enableProjectDeadlineReminders: true,
  enableTaskUpcomingReminders: true,
  enableTaskOverdueReminders: true,
  appTitle: 'LPMS Admin',
  defaultPageSize: 10,
};

const SettingsContext = createContext(null);

export function SettingsProvider({ children }) {
  const { isAuthenticated, isAdmin, loading: authLoading } = useAuth();
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [settingsLoaded, setSettingsLoaded] = useState(false);
  const [logoUrl, setLogoUrl] = useState(null);
  const logoUrlRef = useRef(null);

  const replaceLogoUrl = useCallback((nextUrl) => {
    if (logoUrlRef.current) {
      URL.revokeObjectURL(logoUrlRef.current);
    }
    logoUrlRef.current = nextUrl;
    setLogoUrl(nextUrl);
  }, []);

  useEffect(() => () => {
    if (logoUrlRef.current) {
      URL.revokeObjectURL(logoUrlRef.current);
    }
  }, []);

  const syncLogoPreview = useCallback(
    async (hasLogo) => {
      if (!hasLogo) {
        replaceLogoUrl(null);
        return;
      }
      try {
        const blob = await settingsService.fetchLogoBlob();
        replaceLogoUrl(URL.createObjectURL(blob));
      } catch {
        replaceLogoUrl(null);
      }
    },
    [replaceLogoUrl]
  );

  const applySettings = useCallback(
    (nextSettings) => {
      const merged = { ...DEFAULT_SETTINGS, ...(nextSettings || {}) };
      setDisplayDateFormat(merged.dateFormat);
      setSettings(merged);
      return merged;
    },
    []
  );

  const refreshSettings = useCallback(async () => {
    if (authLoading) return;

    if (!isAuthenticated) {
      applySettings(DEFAULT_SETTINGS);
      replaceLogoUrl(null);
      setSettingsLoaded(true);
      return;
    }

    setSettingsLoaded(false);
    try {
      const res = isAdmin
        ? await settingsService.getSettings()
        : await settingsService.getClientConfig();
      const loaded = applySettings(res.data?.settings);
      await syncLogoPreview(loaded.hasCompanyLogo);
    } catch {
      applySettings(DEFAULT_SETTINGS);
    } finally {
      setSettingsLoaded(true);
    }
  }, [applySettings, authLoading, isAdmin, isAuthenticated, replaceLogoUrl, syncLogoPreview]);

  useEffect(() => {
    refreshSettings();
  }, [refreshSettings]);

  const updateSettings = async (payload) => {
    const res = await settingsService.updateSettings(payload);
    applySettings(res.data?.settings);
    return res;
  };

  const uploadLogo = async (file) => {
    const res = await settingsService.uploadLogo(file);
    const updated = applySettings(res.data?.settings);
    await syncLogoPreview(updated.hasCompanyLogo);
    return res;
  };

  const removeLogo = async () => {
    const res = await settingsService.deleteLogo();
    applySettings(res.data?.settings);
    replaceLogoUrl(null);
    return res;
  };

  return (
    <SettingsContext.Provider
      value={{
        settings,
        settingsLoaded,
        logoUrl,
        refreshSettings,
        updateSettings,
        uploadLogo,
        removeLogo,
      }}
    >
      {children}
    </SettingsContext.Provider>
  );
}

export default SettingsContext;
