/**
 * LobsterAI daily auto check-in toggle.
 *
 * The backend persists the switch as lobsterai.auto-checkin and runs a daily
 * background sweep that claims the daily check-in reward for all LobsterAI
 * credentials.
 */

import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ToggleSwitch } from '@/components/ui/ToggleSwitch';
import { lobsterAICheckinApi } from '@/services/api';
import { useNotificationStore } from '@/stores';
import styles from '@/pages/QuotaPage.module.scss';

export function LobsterAIAutoCheckinToggle() {
  const { t } = useTranslation();
  const showNotification = useNotificationStore((state) => state.showNotification);
  const [enabled, setEnabled] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const value = await lobsterAICheckinApi.getAutoCheckin();
        if (active) setEnabled(value);
      } catch (err: unknown) {
        if (!active) return;
        const message = err instanceof Error ? err.message : t('common.unknown_error');
        showNotification(t('lobsterai_quota.auto_checkin_load_failed', { message }), 'error');
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [showNotification, t]);

  const handleChange = useCallback(
    async (next: boolean) => {
      if (saving) return;
      setSaving(true);
      setEnabled(next);
      try {
        const saved = await lobsterAICheckinApi.setAutoCheckin(next);
        setEnabled(saved);
        showNotification(
          saved
            ? t('lobsterai_quota.auto_checkin_enabled')
            : t('lobsterai_quota.auto_checkin_disabled'),
          'success'
        );
      } catch (err: unknown) {
        setEnabled(!next);
        const message = err instanceof Error ? err.message : t('common.unknown_error');
        showNotification(t('lobsterai_quota.auto_checkin_update_failed', { message }), 'error');
      } finally {
        setSaving(false);
      }
    },
    [saving, showNotification, t]
  );

  return (
    <div className={styles.autoCheckinToggle} title={t('lobsterai_quota.auto_checkin_hint')}>
      <ToggleSwitch
        checked={enabled}
        onChange={(value) => void handleChange(value)}
        label={t('lobsterai_quota.auto_checkin_label')}
        ariaLabel={t('lobsterai_quota.auto_checkin_label')}
        disabled={loading || saving}
      />
    </div>
  );
}
