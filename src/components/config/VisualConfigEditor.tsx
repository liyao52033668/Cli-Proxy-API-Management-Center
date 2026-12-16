import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ComponentType,
  type ReactNode,
} from 'react';
import { useTranslation } from 'react-i18next';
import { usePageTransitionLayer } from '@/components/common/PageTransitionLayer';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { ToggleSwitch } from '@/components/ui/ToggleSwitch';
import {
  IconCode,
  IconDiamond,
  IconKey,
  IconSatellite,
  IconSettings,
  IconShield,
  IconTimer,
  IconTrendingUp,
  type IconProps,
} from '@/components/ui/icons';
import { ConfigSection } from '@/components/config/ConfigSection';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import type {
  PayloadFilterRule,
  PayloadReplaceRule,
  PayloadParamValidationErrorCode,
  PayloadRule,
  VisualConfigFieldPath,
  VisualConfigValidationErrorCode,
  VisualConfigValidationErrors,
  VisualConfigValues,
} from '@/types/visualConfig';
import {
  ApiKeysCardEditor,
  PayloadFilterRulesEditor,
  PayloadReplaceRulesEditor,
  PayloadRulesEditor,
  SensitiveWordReplacementEditor,
  StringListEditor,
} from './VisualConfigEditorBlocks';
import styles from './VisualConfigEditor.module.scss';

type VisualSectionId =
  | 'server'
  | 'tls'
  | 'remote'
  | 'auth'
  | 'system'
  | 'network'
  | 'qoder'
  | 'quota'
  | 'streaming'
  | 'payload';

type VisualSection = {
  id: VisualSectionId;
  title: string;
  description: string;
  icon: ComponentType<IconProps>;
  errorCount: number;
};

interface VisualConfigEditorProps {
  values: VisualConfigValues;
  validationErrors?: VisualConfigValidationErrors;
  hasPayloadValidationErrors?: boolean;
  disabled?: boolean;
  onChange: (values: Partial<VisualConfigValues>) => void;
}

function getValidationMessage(
  t: ReturnType<typeof useTranslation>['t'],
  errorCode?: VisualConfigValidationErrorCode | PayloadParamValidationErrorCode
) {
  if (!errorCode) return undefined;
  return t(`config_management.visual.validation.${errorCode}`);
}

type ToggleRowProps = {
  title: string;
  description?: string;
  checked: boolean;
  disabled?: boolean;
  onChange: (value: boolean) => void;
};

function ToggleRow({ title, description, checked, disabled, onChange }: ToggleRowProps) {
  return (
    <div className={styles.toggleRow}>
      <div className={styles.toggleCopy}>
        <div className={styles.toggleTitle}>{title}</div>
        {description ? <div className={styles.toggleDescription}>{description}</div> : null}
      </div>
      <ToggleSwitch checked={checked} onChange={onChange} disabled={disabled} ariaLabel={title} />
    </div>
  );
}

function SectionGrid({ children }: { children: ReactNode }) {
  return <div className={styles.sectionGrid}>{children}</div>;
}

function SectionStack({ children }: { children: ReactNode }) {
  return <div className={styles.sectionStack}>{children}</div>;
}

function Divider() {
  return <div className={styles.divider} />;
}

function SectionSubsection({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <div className={styles.subsection}>
      <div className={styles.subsectionHeader}>
        <h3 className={styles.subsectionTitle}>{title}</h3>
        {description ? <p className={styles.subsectionDescription}>{description}</p> : null}
      </div>
      {children}
    </div>
  );
}

function FieldShell({
  label,
  labelId,
  htmlFor,
  hint,
  hintId,
  error,
  errorId,
  children,
}: {
  label: string;
  labelId?: string;
  htmlFor?: string;
  hint?: string;
  hintId?: string;
  error?: string;
  errorId?: string;
  children: ReactNode;
}) {
  return (
    <div className={styles.fieldShell}>
      <label id={labelId} htmlFor={htmlFor} className={styles.fieldLabel}>
        {label}
      </label>
      {children}
      {error ? (
        <div id={errorId} className="error-box">
          {error}
        </div>
      ) : null}
      {hint ? (
        <div id={hintId} className={styles.fieldHint}>
          {hint}
        </div>
      ) : null}
    </div>
  );
}

export function VisualConfigEditor({
  values,
  validationErrors,
  hasPayloadValidationErrors = false,
  disabled = false,
  onChange,
}: VisualConfigEditorProps) {
  const { t } = useTranslation();
  const pageTransitionLayer = usePageTransitionLayer();
  const isCurrentLayer = pageTransitionLayer ? pageTransitionLayer.isCurrentLayer : true;
  const isMobile = useMediaQuery('(max-width: 768px)');
  const routingStrategyLabelId = useId();
  const routingStrategyHintId = `${routingStrategyLabelId}-hint`;
  const keepaliveInputId = useId();
  const keepaliveHintId = `${keepaliveInputId}-hint`;
  const keepaliveErrorId = `${keepaliveInputId}-error`;
  const nonstreamKeepaliveInputId = useId();
  const nonstreamKeepaliveHintId = `${nonstreamKeepaliveInputId}-hint`;
  const nonstreamKeepaliveErrorId = `${nonstreamKeepaliveInputId}-error`;
  const [activeSectionId, setActiveSectionId] = useState<VisualSectionId>('server');
  const sectionRefs = useRef<Partial<Record<VisualSectionId, HTMLElement | null>>>({});
  const mobileNavScrollerRef = useRef<HTMLDivElement | null>(null);
  const mobileNavButtonRefs = useRef<Partial<Record<VisualSectionId, HTMLButtonElement | null>>>(
    {}
  );
  const programmaticScrollUntilRef = useRef(0);

  const getHeaderHeight = useCallback(() => {
    const header = document.querySelector('.main-header') as HTMLElement | null;
    if (header) return header.getBoundingClientRect().height;

    const raw = getComputedStyle(document.documentElement).getPropertyValue('--header-height');
    const value = Number.parseFloat(raw);
    return Number.isFinite(value) ? value : 0;
  }, []);

  const getStickyNavOffset = useCallback(() => {
    if (!isMobile) return 0;
    const stickyNav = mobileNavScrollerRef.current?.parentElement;
    if (!stickyNav) return 0;
    return stickyNav.getBoundingClientRect().height;
  }, [isMobile]);

  const getDesktopScrollContainer = useCallback((): HTMLElement | null => {
    const content = document.querySelector('.content') as HTMLElement | null;
    if (content && content.scrollHeight > content.clientHeight + 1) {
      return content;
    }
    return null;
  }, []);

  const isKeepaliveDisabled =
    values.streaming.keepaliveSeconds === '' || values.streaming.keepaliveSeconds === '0';
  const isNonstreamKeepaliveDisabled =
    values.streaming.nonstreamKeepaliveInterval === '' ||
    values.streaming.nonstreamKeepaliveInterval === '0';

  const portError = getValidationMessage(t, validationErrors?.port);
  const logsMaxSizeError = getValidationMessage(t, validationErrors?.logsMaxTotalSizeMb);
  const errorLogsMaxFilesError = getValidationMessage(t, validationErrors?.errorLogsMaxFiles);
  const redisUsageQueueRetentionSecondsError = getValidationMessage(
    t,
    validationErrors?.redisUsageQueueRetentionSeconds
  );
  const requestRetryError = getValidationMessage(t, validationErrors?.requestRetry);
  const maxRetryCredentialsError = getValidationMessage(t, validationErrors?.maxRetryCredentials);
  const maxRetryIntervalError = getValidationMessage(t, validationErrors?.maxRetryInterval);
  const transientErrorCooldownSecondsError = getValidationMessage(
    t,
    validationErrors?.transientErrorCooldownSeconds
  );
  const authAutoRefreshWorkersError = getValidationMessage(
    t,
    validationErrors?.authAutoRefreshWorkers
  );
  const antigravityConnPoolMaxIdleConnsError = getValidationMessage(
    t,
    validationErrors?.antigravityConnectionPoolMaxIdleConnsPerHost
  );
  const antigravityRateLimitRpmError = getValidationMessage(
    t,
    validationErrors?.antigravityRateLimitRpm
  );
  const qoderQueueMaxRoundsError = getValidationMessage(t, validationErrors?.qoderQueueMaxRounds);
  const qoderQueueMaxWaitSecondsError = getValidationMessage(
    t,
    validationErrors?.qoderQueueMaxWaitSeconds
  );
  const qoderQueueBudgetSecondsError = getValidationMessage(
    t,
    validationErrors?.qoderQueueBudgetSeconds
  );
  const qoderQueueJitterSecondsError = getValidationMessage(
    t,
    validationErrors?.qoderQueueJitterSeconds
  );
  const qoderToolResultKeepCharsError = getValidationMessage(
    t,
    validationErrors?.qoderToolResultKeepChars
  );
  const qoderToolResultKeepTailError = getValidationMessage(
    t,
    validationErrors?.qoderToolResultKeepTail
  );
  const qoderMaxRequestBodyMbError = getValidationMessage(
    t,
    validationErrors?.qoderMaxRequestBodyMb
  );
  const qoderPacingMaxConcurrencyError = getValidationMessage(
    t,
    validationErrors?.qoderPacingMaxConcurrency
  );
  const qoderPacingMinGapMsError = getValidationMessage(t, validationErrors?.qoderPacingMinGapMs);
  const keepaliveError = getValidationMessage(t, validationErrors?.['streaming.keepaliveSeconds']);
  const bootstrapRetriesError = getValidationMessage(
    t,
    validationErrors?.['streaming.bootstrapRetries']
  );
  const nonstreamKeepaliveError = getValidationMessage(
    t,
    validationErrors?.['streaming.nonstreamKeepaliveInterval']
  );

  const handleApiKeysTextChange = useCallback(
    (apiKeysText: string) => onChange({ apiKeysText }),
    [onChange]
  );
  const handlePayloadDefaultRulesChange = useCallback(
    (payloadDefaultRules: PayloadRule[]) => onChange({ payloadDefaultRules }),
    [onChange]
  );
  const handlePayloadDefaultRawRulesChange = useCallback(
    (payloadDefaultRawRules: PayloadRule[]) => onChange({ payloadDefaultRawRules }),
    [onChange]
  );
  const handlePayloadOverrideRulesChange = useCallback(
    (payloadOverrideRules: PayloadRule[]) => onChange({ payloadOverrideRules }),
    [onChange]
  );
  const handlePayloadOverrideRawRulesChange = useCallback(
    (payloadOverrideRawRules: PayloadRule[]) => onChange({ payloadOverrideRawRules }),
    [onChange]
  );
  const handlePayloadFilterRulesChange = useCallback(
    (payloadFilterRules: PayloadFilterRule[]) => onChange({ payloadFilterRules }),
    [onChange]
  );
  const handlePayloadReplaceRulesChange = useCallback(
    (payloadReplaceRules: PayloadReplaceRule[]) => onChange({ payloadReplaceRules }),
    [onChange]
  );

  const countErrors = useCallback(
    (fields: VisualConfigFieldPath[]) =>
      fields.reduce((total, field) => total + (validationErrors?.[field] ? 1 : 0), 0),
    [validationErrors]
  );

  const sections = useMemo<VisualSection[]>(
    () => [
      {
        id: 'server',
        title: t('config_management.visual.sections.server.title'),
        description: t('config_management.visual.sections.server.description'),
        icon: IconSettings,
        errorCount: countErrors(['port']),
      },
      {
        id: 'tls',
        title: t('config_management.visual.sections.tls.title'),
        description: t('config_management.visual.sections.tls.description'),
        icon: IconShield,
        errorCount: 0,
      },
      {
        id: 'remote',
        title: t('config_management.visual.sections.remote.title'),
        description: t('config_management.visual.sections.remote.description'),
        icon: IconSatellite,
        errorCount: 0,
      },
      {
        id: 'auth',
        title: t('config_management.visual.sections.auth.title'),
        description: t('config_management.visual.sections.auth.description'),
        icon: IconKey,
        errorCount: countErrors(['authAutoRefreshWorkers']),
      },
      {
        id: 'system',
        title: t('config_management.visual.sections.system.title'),
        description: t('config_management.visual.sections.system.description'),
        icon: IconDiamond,
        errorCount: countErrors([
          'logsMaxTotalSizeMb',
          'errorLogsMaxFiles',
          'redisUsageQueueRetentionSeconds',
        ]),
      },
      {
        id: 'network',
        title: t('config_management.visual.sections.network.title'),
        description: t('config_management.visual.sections.network.description'),
        icon: IconTrendingUp,
        errorCount: countErrors([
          'requestRetry',
          'maxRetryCredentials',
          'maxRetryInterval',
          'transientErrorCooldownSeconds',
          'antigravityConnectionPoolMaxIdleConnsPerHost',
          'antigravityRateLimitRpm',
        ]),
      },
      {
        id: 'qoder',
        title: t('config_management.visual.sections.qoder.title'),
        description: t('config_management.visual.sections.qoder.description'),
        icon: IconSatellite,
        errorCount: countErrors([
          'qoderQueueMaxRounds',
          'qoderQueueMaxWaitSeconds',
          'qoderQueueBudgetSeconds',
          'qoderQueueJitterSeconds',
          'qoderToolResultKeepChars',
          'qoderToolResultKeepTail',
          'qoderMaxRequestBodyMb',
          'qoderPacingMaxConcurrency',
          'qoderPacingMinGapMs',
        ]),
      },
      {
        id: 'quota',
        title: t('config_management.visual.sections.quota.title'),
        description: t('config_management.visual.sections.quota.description'),
        icon: IconTimer,
        errorCount: 0,
      },
      {
        id: 'streaming',
        title: t('config_management.visual.sections.streaming.title'),
        description: t('config_management.visual.sections.streaming.description'),
        icon: IconSatellite,
        errorCount: countErrors([
          'streaming.keepaliveSeconds',
          'streaming.bootstrapRetries',
          'streaming.nonstreamKeepaliveInterval',
        ]),
      },
      {
        id: 'payload',
        title: t('config_management.visual.sections.payload.title'),
        description: t('config_management.visual.sections.payload.description'),
        icon: IconCode,
        errorCount: hasPayloadValidationErrors ? 1 : 0,
      },
    ],
    [countErrors, hasPayloadValidationErrors, t]
  );

  const hasValidationIssues =
    sections.some((section) => section.errorCount > 0) || hasPayloadValidationErrors;

  useEffect(() => {
    if (!isCurrentLayer) return undefined;
    if (typeof IntersectionObserver === 'undefined') return undefined;

    const observer = new IntersectionObserver(
      (entries) => {
        // Ignore observer churn while a quick-jump scroll is in progress.
        if (Date.now() < programmaticScrollUntilRef.current) return;

        const visibleEntries = entries
          .filter((entry) => entry.isIntersecting)
          .sort((left, right) => right.intersectionRatio - left.intersectionRatio);

        if (visibleEntries.length === 0) return;
        setActiveSectionId(visibleEntries[0].target.id as VisualSectionId);
      },
      {
        rootMargin: '-18% 0px -58% 0px',
        threshold: [0.12, 0.3, 0.55],
      }
    );

    for (const section of sections) {
      const element = sectionRefs.current[section.id];
      if (element) observer.observe(element);
    }

    return () => observer.disconnect();
  }, [isCurrentLayer, sections]);

  useEffect(() => {
    if (!isCurrentLayer || !isMobile) return;
    const scroller = mobileNavScrollerRef.current;
    const button = mobileNavButtonRefs.current[activeSectionId];
    if (!scroller || !button) return;

    const scrollerRect = scroller.getBoundingClientRect();
    const buttonRect = button.getBoundingClientRect();
    const centeredLeft =
      scroller.scrollLeft +
      (buttonRect.left - scrollerRect.left) -
      (scroller.clientWidth - buttonRect.width) / 2;
    const maxScrollLeft = Math.max(scroller.scrollWidth - scroller.clientWidth, 0);
    const targetLeft = Math.min(Math.max(centeredLeft, 0), maxScrollLeft);

    scroller.scrollTo({
      left: targetLeft,
      behavior: 'smooth',
    });
  }, [activeSectionId, isCurrentLayer, isMobile]);

  const handleSectionJump = useCallback(
    (sectionId: VisualSectionId) => {
      const element = sectionRefs.current[sectionId];
      if (!element) return;

      setActiveSectionId(sectionId);
      // Keep the clicked status sticky while smooth scrolling settles.
      programmaticScrollUntilRef.current = Date.now() + 900;

      const headerHeight = getHeaderHeight();
      const stickyNavOffset = getStickyNavOffset();
      // page-transition layers use transform/overflow, so native scrollIntoView is unreliable.
      // Mobile layout scrolls the document; desktop scrolls `.content` (same as ProviderNav).
      if (isMobile) {
        const offset = headerHeight + stickyNavOffset + 12;
        const scrollY = window.scrollY || document.documentElement.scrollTop || 0;
        const elementTop = element.getBoundingClientRect().top + scrollY;
        window.scrollTo({ top: Math.max(0, elementTop - offset), behavior: 'smooth' });
        return;
      }

      const container = getDesktopScrollContainer();
      if (container) {
        const containerRect = container.getBoundingClientRect();
        const elementRect = element.getBoundingClientRect();
        const nextTop = container.scrollTop + (elementRect.top - containerRect.top) - 24;
        container.scrollTo({ top: Math.max(0, nextTop), behavior: 'smooth' });
        return;
      }

      const scrollY = window.scrollY || document.documentElement.scrollTop || 0;
      const elementTop = element.getBoundingClientRect().top + scrollY;
      window.scrollTo({ top: Math.max(0, elementTop - headerHeight - 12), behavior: 'smooth' });
    },
    [getDesktopScrollContainer, getHeaderHeight, getStickyNavOffset, isMobile]
  );

  return (
    <div className={styles.visualEditor}>
      <div className={styles.overview}>
        <div className={styles.overviewHeader}>
          <div className={styles.overviewMeta}>
            <span className={styles.overviewPill}>
              {t('config_management.visual.quick_jump', { defaultValue: '快速跳转' })}
            </span>
            {hasValidationIssues ? (
              <span className={`${styles.overviewPill} ${styles.overviewPillWarning}`}>
                {t('config_management.visual.validation.validation_blocked')}
              </span>
            ) : null}
          </div>
        </div>

        <div className={styles.overviewFocusList}>
          {sections.map((section, index) => {
            const Icon = section.icon;

            return (
              <button
                key={section.id}
                type="button"
                className={`${styles.overviewFocusLink} ${
                  activeSectionId === section.id ? styles.overviewFocusLinkActive : ''
                }`}
                onClick={() => handleSectionJump(section.id)}
              >
                <span className={styles.focusIndex}>{String(index + 1).padStart(2, '0')}</span>
                <span className={styles.focusIcon}>
                  <Icon size={16} />
                </span>
                <span className={styles.focusCopy}>
                  <span className={styles.focusTitle}>{section.title}</span>
                  <span className={styles.focusDescription}>{section.description}</span>
                </span>
                {section.errorCount > 0 ? (
                  <span className={styles.navBadge} aria-hidden="true">
                    {section.errorCount}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
      </div>

      <div className={styles.workspace}>
        {isMobile ? (
          <div className={styles.mobileSectionNav}>
            <div
              ref={mobileNavScrollerRef}
              className={styles.mobileSectionNavScroller}
              aria-label={t('config_management.visual.quick_jump', { defaultValue: '快速跳转' })}
            >
              {sections.map((section, index) => (
                <button
                  key={section.id}
                  ref={(node) => {
                    mobileNavButtonRefs.current[section.id] = node;
                  }}
                  type="button"
                  className={`${styles.mobileSectionNavButton} ${
                    activeSectionId === section.id ? styles.mobileSectionNavButtonActive : ''
                  }`}
                  onClick={() => handleSectionJump(section.id)}
                >
                  <span className={styles.mobileSectionNavIndex}>
                    {String(index + 1).padStart(2, '0')}
                  </span>
                  <span className={styles.mobileSectionNavLabel}>{section.title}</span>
                  {section.errorCount > 0 ? (
                    <span className={styles.mobileSectionNavBadge} aria-hidden="true">
                      {section.errorCount}
                    </span>
                  ) : null}
                </button>
              ))}
            </div>
          </div>
        ) : null}

        <div className={styles.sections}>
          <ConfigSection
            id="server"
            ref={(node) => {
              sectionRefs.current.server = node;
            }}
            indexLabel="01"
            icon={<IconSettings size={16} />}
            title={t('config_management.visual.sections.server.title')}
            description={t('config_management.visual.sections.server.description')}
          >
            <SectionGrid>
              <Input
                label={t('config_management.visual.sections.server.host')}
                placeholder="0.0.0.0"
                value={values.host}
                onChange={(e) => onChange({ host: e.target.value })}
                disabled={disabled}
              />
              <Input
                label={t('config_management.visual.sections.server.port')}
                type="number"
                placeholder="8317"
                value={values.port}
                onChange={(e) => onChange({ port: e.target.value })}
                disabled={disabled}
                error={portError}
              />
            </SectionGrid>
            <SectionStack>
              <SectionSubsection
                title={t('config_management.visual.sections.server.trusted_proxies')}
                description={t('config_management.visual.sections.server.trusted_proxies_desc')}
              >
                <StringListEditor
                  value={values.trustedProxies}
                  disabled={disabled}
                  placeholder="192.0.2.0/24"
                  inputAriaLabel={t(
                    'config_management.visual.sections.server.trusted_proxies_input'
                  )}
                  onChange={(trustedProxies) => onChange({ trustedProxies })}
                />
              </SectionSubsection>
            </SectionStack>
          </ConfigSection>

          <ConfigSection
            id="tls"
            ref={(node) => {
              sectionRefs.current.tls = node;
            }}
            indexLabel="02"
            icon={<IconShield size={16} />}
            title={t('config_management.visual.sections.tls.title')}
            description={t('config_management.visual.sections.tls.description')}
          >
            <SectionStack>
              <ToggleRow
                title={t('config_management.visual.sections.tls.enable')}
                description={t('config_management.visual.sections.tls.enable_desc')}
                checked={values.tlsEnable}
                disabled={disabled}
                onChange={(tlsEnable) => onChange({ tlsEnable })}
              />

              {values.tlsEnable ? (
                <>
                  <Divider />
                  <SectionGrid>
                    <Input
                      label={t('config_management.visual.sections.tls.cert')}
                      placeholder="/path/to/cert.pem"
                      value={values.tlsCert}
                      onChange={(e) => onChange({ tlsCert: e.target.value })}
                      disabled={disabled}
                    />
                    <Input
                      label={t('config_management.visual.sections.tls.key')}
                      placeholder="/path/to/key.pem"
                      value={values.tlsKey}
                      onChange={(e) => onChange({ tlsKey: e.target.value })}
                      disabled={disabled}
                    />
                  </SectionGrid>
                </>
              ) : null}
            </SectionStack>
          </ConfigSection>

          <ConfigSection
            id="remote"
            ref={(node) => {
              sectionRefs.current.remote = node;
            }}
            indexLabel="03"
            icon={<IconSatellite size={16} />}
            title={t('config_management.visual.sections.remote.title')}
            description={t('config_management.visual.sections.remote.description')}
          >
            <SectionStack>
              <ToggleRow
                title={t('config_management.visual.sections.remote.allow_remote')}
                description={t('config_management.visual.sections.remote.allow_remote_desc')}
                checked={values.rmAllowRemote}
                disabled={disabled}
                onChange={(rmAllowRemote) => onChange({ rmAllowRemote })}
              />
              <ToggleRow
                title={t('config_management.visual.sections.remote.disable_panel')}
                description={t('config_management.visual.sections.remote.disable_panel_desc')}
                checked={values.rmDisableControlPanel}
                disabled={disabled}
                onChange={(rmDisableControlPanel) => onChange({ rmDisableControlPanel })}
              />
              <ToggleRow
                title={t('config_management.visual.sections.remote.disable_auto_update_panel')}
                description={t(
                  'config_management.visual.sections.remote.disable_auto_update_panel_desc'
                )}
                checked={values.rmDisableAutoUpdatePanel}
                disabled={disabled}
                onChange={(rmDisableAutoUpdatePanel) => onChange({ rmDisableAutoUpdatePanel })}
              />
              <SectionSubsection
                title={t('config_management.visual.sections.remote.cors_allowed_origins')}
                description={t(
                  'config_management.visual.sections.remote.cors_allowed_origins_desc'
                )}
              >
                <StringListEditor
                  value={values.corsAllowedOrigins}
                  disabled={disabled}
                  placeholder="https://admin.example.com"
                  inputAriaLabel={t(
                    'config_management.visual.sections.remote.cors_allowed_origins_input'
                  )}
                  onChange={(corsAllowedOrigins) => onChange({ corsAllowedOrigins })}
                />
              </SectionSubsection>
              <SectionGrid>
                <Input
                  label={t('config_management.visual.sections.remote.secret_key')}
                  type="password"
                  placeholder={t('config_management.visual.sections.remote.secret_key_placeholder')}
                  value={values.rmSecretKey}
                  onChange={(e) => onChange({ rmSecretKey: e.target.value })}
                  disabled={disabled}
                />
                <Input
                  label={t('config_management.visual.sections.remote.panel_repo')}
                  placeholder="https://github.com/router-for-me/Cli-Proxy-API-Management-Center"
                  value={values.rmPanelRepo}
                  onChange={(e) => onChange({ rmPanelRepo: e.target.value })}
                  disabled={disabled}
                />
              </SectionGrid>
            </SectionStack>
          </ConfigSection>

          <ConfigSection
            id="auth"
            ref={(node) => {
              sectionRefs.current.auth = node;
            }}
            indexLabel="04"
            icon={<IconKey size={16} />}
            title={t('config_management.visual.sections.auth.title')}
            description={t('config_management.visual.sections.auth.description')}
          >
            <SectionStack>
              <ToggleRow
                title={t('config_management.visual.sections.auth.incognito_browser')}
                description={t('config_management.visual.sections.auth.incognito_browser_desc')}
                checked={values.incognitoBrowser}
                disabled={disabled}
                onChange={(incognitoBrowser) => onChange({ incognitoBrowser })}
              />
              <Input
                label={t('config_management.visual.sections.auth.auth_dir')}
                placeholder="~/.cli-proxy-api"
                value={values.authDir}
                onChange={(e) => onChange({ authDir: e.target.value })}
                disabled={disabled}
                hint={t('config_management.visual.sections.auth.auth_dir_hint')}
              />
              <Input
                label={t('config_management.visual.sections.auth.auth_auto_refresh_workers')}
                type="number"
                placeholder="0"
                value={values.authAutoRefreshWorkers}
                onChange={(e) => onChange({ authAutoRefreshWorkers: e.target.value })}
                disabled={disabled}
                hint={t('config_management.visual.sections.auth.auth_auto_refresh_workers_hint')}
                error={authAutoRefreshWorkersError}
              />
              <SectionSubsection
                title={t('config_management.visual.sections.auth.ignored_json_paths')}
                description={t('config_management.visual.sections.auth.ignored_json_paths_desc')}
              >
                <StringListEditor
                  value={values.ignoredAuthJsonPaths}
                  disabled={disabled}
                  placeholder=".management/codex-inspection-latest.json"
                  inputAriaLabel={t(
                    'config_management.visual.sections.auth.ignored_json_paths_input'
                  )}
                  onChange={(ignoredAuthJsonPaths) => onChange({ ignoredAuthJsonPaths })}
                />
              </SectionSubsection>
              <div className={styles.subsection}>
                <ApiKeysCardEditor
                  value={values.apiKeysText}
                  disabled={disabled}
                  onChange={handleApiKeysTextChange}
                />
              </div>
            </SectionStack>
          </ConfigSection>

          <ConfigSection
            id="system"
            ref={(node) => {
              sectionRefs.current.system = node;
            }}
            indexLabel="05"
            icon={<IconDiamond size={16} />}
            title={t('config_management.visual.sections.system.title')}
            description={t('config_management.visual.sections.system.description')}
          >
            <SectionStack>
              <SectionGrid>
                <ToggleRow
                  title={t('config_management.visual.sections.system.debug')}
                  description={t('config_management.visual.sections.system.debug_desc')}
                  checked={values.debug}
                  disabled={disabled}
                  onChange={(debug) => onChange({ debug })}
                />
                <ToggleRow
                  title={t('config_management.visual.sections.system.commercial_mode')}
                  description={t('config_management.visual.sections.system.commercial_mode_desc')}
                  checked={values.commercialMode}
                  disabled={disabled}
                  onChange={(commercialMode) => onChange({ commercialMode })}
                />
                <ToggleRow
                  title={t('config_management.visual.sections.system.logging_to_file')}
                  description={t('config_management.visual.sections.system.logging_to_file_desc')}
                  checked={values.loggingToFile}
                  disabled={disabled}
                  onChange={(loggingToFile) => onChange({ loggingToFile })}
                />
                <ToggleRow
                  title={t('config_management.visual.sections.system.request_log')}
                  description={t('config_management.visual.sections.system.request_log_desc')}
                  checked={values.requestLog}
                  disabled={disabled}
                  onChange={(requestLog) => onChange({ requestLog })}
                />
                <ToggleRow
                  title={t('config_management.visual.sections.system.usage_statistics')}
                  description={t('config_management.visual.sections.system.usage_statistics_desc')}
                  checked={values.usageStatisticsEnabled}
                  disabled={disabled}
                  onChange={(usageStatisticsEnabled) => onChange({ usageStatisticsEnabled })}
                />
              </SectionGrid>

              <SectionGrid>
                <Input
                  label={t('config_management.visual.sections.system.logs_max_size')}
                  type="number"
                  placeholder="0"
                  value={values.logsMaxTotalSizeMb}
                  onChange={(e) => onChange({ logsMaxTotalSizeMb: e.target.value })}
                  disabled={disabled}
                  error={logsMaxSizeError}
                />
                <Input
                  label={t('config_management.visual.sections.system.error_logs_max_files')}
                  type="number"
                  placeholder="10"
                  value={values.errorLogsMaxFiles}
                  onChange={(e) => onChange({ errorLogsMaxFiles: e.target.value })}
                  disabled={disabled}
                  error={errorLogsMaxFilesError}
                />
                <Input
                  label={t('config_management.visual.sections.system.redis_usage_retention')}
                  type="number"
                  placeholder="60"
                  value={values.redisUsageQueueRetentionSeconds}
                  onChange={(e) => onChange({ redisUsageQueueRetentionSeconds: e.target.value })}
                  disabled={disabled}
                  hint={t('config_management.visual.sections.system.redis_usage_retention_hint')}
                  error={redisUsageQueueRetentionSecondsError}
                />
                <FieldShell
                  label={t('config_management.visual.sections.system.disable_image_generation')}
                  hint={t('config_management.visual.sections.system.disable_image_generation_hint')}
                >
                  <Select
                    value={values.disableImageGeneration}
                    options={[
                      {
                        value: 'false',
                        label: t('config_management.visual.sections.system.image_generation_enabled'),
                      },
                      {
                        value: 'chat',
                        label: t(
                          'config_management.visual.sections.system.image_generation_chat_disabled'
                        ),
                      },
                      {
                        value: 'true',
                        label: t('config_management.visual.sections.system.image_generation_disabled'),
                      },
                    ]}
                    disabled={disabled}
                    ariaLabel={t(
                      'config_management.visual.sections.system.disable_image_generation'
                    )}
                    onChange={(disableImageGeneration) =>
                      onChange({
                        disableImageGeneration:
                          disableImageGeneration as VisualConfigValues['disableImageGeneration'],
                      })
                    }
                  />
                </FieldShell>
                <Input
                  label={t('config_management.visual.sections.system.gpt_image_2_base_model')}
                  placeholder="gpt-5.4-mini"
                  value={values.gptImage2BaseModel}
                  onChange={(e) => onChange({ gptImage2BaseModel: e.target.value })}
                  disabled={disabled}
                  hint={t('config_management.visual.sections.system.gpt_image_2_base_model_hint')}
                />
              </SectionGrid>
            </SectionStack>
          </ConfigSection>

          <ConfigSection
            id="network"
            ref={(node) => {
              sectionRefs.current.network = node;
            }}
            indexLabel="06"
            icon={<IconTrendingUp size={16} />}
            title={t('config_management.visual.sections.network.title')}
            description={t('config_management.visual.sections.network.description')}
          >
            <SectionStack>
              <SectionGrid>
                <Input
                  label={t('config_management.visual.sections.network.proxy_url')}
                  placeholder="socks5://user:pass@127.0.0.1:1080/"
                  value={values.proxyUrl}
                  onChange={(e) => onChange({ proxyUrl: e.target.value })}
                  disabled={disabled}
                />
                <Input
                  label={t('config_management.visual.sections.network.request_retry')}
                  type="number"
                  placeholder="3"
                  value={values.requestRetry}
                  onChange={(e) => onChange({ requestRetry: e.target.value })}
                  disabled={disabled}
                  error={requestRetryError}
                />
                <Input
                  label={t('config_management.visual.sections.network.max_retry_credentials')}
                  type="number"
                  placeholder="0"
                  value={values.maxRetryCredentials}
                  onChange={(e) => onChange({ maxRetryCredentials: e.target.value })}
                  disabled={disabled}
                  hint={t('config_management.visual.sections.network.max_retry_credentials_hint')}
                  error={maxRetryCredentialsError}
                />
                <Input
                  label={t('config_management.visual.sections.network.max_retry_interval')}
                  type="number"
                  placeholder="30"
                  value={values.maxRetryInterval}
                  onChange={(e) => onChange({ maxRetryInterval: e.target.value })}
                  disabled={disabled}
                  error={maxRetryIntervalError}
                />
                <Input
                  label={t('config_management.visual.sections.network.transient_error_cooldown_seconds')}
                  type="number"
                  placeholder="0"
                  value={values.transientErrorCooldownSeconds}
                  onChange={(e) => onChange({ transientErrorCooldownSeconds: e.target.value })}
                  disabled={disabled}
                  hint={t(
                    'config_management.visual.sections.network.transient_error_cooldown_seconds_hint'
                  )}
                  error={transientErrorCooldownSecondsError}
                />
                <FieldShell
                  label={t('config_management.visual.sections.network.routing_strategy')}
                  labelId={routingStrategyLabelId}
                  hint={t('config_management.visual.sections.network.routing_strategy_hint')}
                  hintId={routingStrategyHintId}
                >
                  <Select
                    value={values.routingStrategy}
                    options={[
                      {
                        value: 'round-robin',
                        label: t('config_management.visual.sections.network.strategy_round_robin'),
                      },
                      {
                        value: 'fill-first',
                        label: t('config_management.visual.sections.network.strategy_fill_first'),
                      },
                    ]}
                    id={`${routingStrategyLabelId}-select`}
                    disabled={disabled}
                    ariaLabelledBy={routingStrategyLabelId}
                    ariaDescribedBy={routingStrategyHintId}
                    onChange={(nextValue) =>
                      onChange({
                        routingStrategy: nextValue as VisualConfigValues['routingStrategy'],
                      })
                    }
                  />
                </FieldShell>
                <Input
                  label={t('config_management.visual.sections.network.session_affinity_ttl')}
                  placeholder="1h"
                  value={values.routingSessionAffinityTTL}
                  onChange={(e) => onChange({ routingSessionAffinityTTL: e.target.value })}
                  disabled={disabled}
                />
              </SectionGrid>

              <SectionGrid>
                <ToggleRow
                  title={t('config_management.visual.sections.network.force_model_prefix')}
                  description={t(
                    'config_management.visual.sections.network.force_model_prefix_desc'
                  )}
                  checked={values.forceModelPrefix}
                  disabled={disabled}
                  onChange={(forceModelPrefix) => onChange({ forceModelPrefix })}
                />
                <ToggleRow
                  title={t('config_management.visual.sections.network.session_affinity')}
                  checked={values.routingSessionAffinity}
                  disabled={disabled}
                  onChange={(routingSessionAffinity) => onChange({ routingSessionAffinity })}
                />
                <ToggleRow
                  title={t('config_management.visual.sections.network.ws_auth')}
                  description={t('config_management.visual.sections.network.ws_auth_desc')}
                  checked={values.wsAuth}
                  disabled={disabled}
                  onChange={(wsAuth) => onChange({ wsAuth })}
                />
                <ToggleRow
                  title={t('config_management.visual.sections.network.allow_query_api_key')}
                  description={t(
                    'config_management.visual.sections.network.allow_query_api_key_desc'
                  )}
                  checked={values.allowQueryApiKey}
                  disabled={disabled}
                  onChange={(allowQueryApiKey) => onChange({ allowQueryApiKey })}
                />
                <ToggleRow
                  title={t('config_management.visual.sections.network.passthrough_headers')}
                  description={t(
                    'config_management.visual.sections.network.passthrough_headers_desc'
                  )}
                  checked={values.passthroughHeaders}
                  disabled={disabled}
                  onChange={(passthroughHeaders) => onChange({ passthroughHeaders })}
                />
                <ToggleRow
                  title={t('config_management.visual.sections.network.enable_gemini_cli_endpoint')}
                  description={t(
                    'config_management.visual.sections.network.enable_gemini_cli_endpoint_desc'
                  )}
                  checked={values.enableGeminiCliEndpoint}
                  disabled={disabled}
                  onChange={(enableGeminiCliEndpoint) => onChange({ enableGeminiCliEndpoint })}
                />
                <ToggleRow
                  title={t('config_management.visual.sections.network.disable_utls')}
                  description={t('config_management.visual.sections.network.disable_utls_desc')}
                  checked={values.disableUtls}
                  disabled={disabled}
                  onChange={(disableUtls) => onChange({ disableUtls })}
                />
                <ToggleRow
                  title={t('config_management.visual.sections.network.inject_x_search')}
                  description={t('config_management.visual.sections.network.inject_x_search_desc')}
                  checked={values.xaiInjectXSearch}
                  disabled={disabled}
                  onChange={(xaiInjectXSearch) => onChange({ xaiInjectXSearch })}
                />
              </SectionGrid>

              <SectionSubsection
                title={t('config_management.visual.sections.network.antigravity_pool_title')}
                description={t(
                  'config_management.visual.sections.network.antigravity_pool_description'
                )}
              >
                <SectionGrid>
                  <ToggleRow
                    title={t(
                      'config_management.visual.sections.network.antigravity_pool_enabled'
                    )}
                    description={t(
                      'config_management.visual.sections.network.antigravity_pool_enabled_desc'
                    )}
                    checked={values.antigravityConnectionPoolEnabled}
                    disabled={disabled}
                    onChange={(antigravityConnectionPoolEnabled) =>
                      onChange({ antigravityConnectionPoolEnabled })
                    }
                  />
                  <Input
                    label={t(
                      'config_management.visual.sections.network.antigravity_pool_idle_timeout'
                    )}
                    placeholder="30s"
                    value={values.antigravityConnectionPoolIdleConnTimeout}
                    onChange={(e) =>
                      onChange({ antigravityConnectionPoolIdleConnTimeout: e.target.value })
                    }
                    disabled={disabled}
                    hint={t(
                      'config_management.visual.sections.network.antigravity_pool_idle_timeout_hint'
                    )}
                  />
                  <Input
                    label={t(
                      'config_management.visual.sections.network.antigravity_pool_max_idle_conns'
                    )}
                    type="number"
                    placeholder="2"
                    value={values.antigravityConnectionPoolMaxIdleConnsPerHost}
                    onChange={(e) =>
                      onChange({ antigravityConnectionPoolMaxIdleConnsPerHost: e.target.value })
                    }
                    disabled={disabled}
                    hint={t(
                      'config_management.visual.sections.network.antigravity_pool_max_idle_conns_hint'
                    )}
                    error={antigravityConnPoolMaxIdleConnsError}
                  />
                </SectionGrid>
              </SectionSubsection>

              <SectionSubsection
                title={t('config_management.visual.sections.network.antigravity_risk_title')}
                description={t(
                  'config_management.visual.sections.network.antigravity_risk_description'
                )}
              >
                <SectionGrid>
                  <Input
                    label={t(
                      'config_management.visual.sections.network.antigravity_rate_limit_rpm'
                    )}
                    type="number"
                    placeholder="0"
                    value={values.antigravityRateLimitRpm}
                    onChange={(e) => onChange({ antigravityRateLimitRpm: e.target.value })}
                    disabled={disabled}
                    hint={t(
                      'config_management.visual.sections.network.antigravity_rate_limit_rpm_hint'
                    )}
                    error={antigravityRateLimitRpmError}
                  />
                  <FieldShell
                    label={t(
                      'config_management.visual.sections.network.antigravity_fingerprint_profile'
                    )}
                    hint={t(
                      'config_management.visual.sections.network.antigravity_fingerprint_profile_hint'
                    )}
                  >
                    <Select
                      value={values.antigravityFingerprintProfile}
                      options={[
                        {
                          value: '',
                          label: t(
                            'config_management.visual.sections.network.antigravity_fingerprint_default'
                          ),
                        },
                        {
                          value: 'per-account',
                          label: t(
                            'config_management.visual.sections.network.antigravity_fingerprint_per_account'
                          ),
                        },
                        {
                          value: 'macos-arm64',
                          label: t(
                            'config_management.visual.sections.network.antigravity_fingerprint_macos_arm64'
                          ),
                        },
                        {
                          value: 'macos-x64',
                          label: t(
                            'config_management.visual.sections.network.antigravity_fingerprint_macos_x64'
                          ),
                        },
                        {
                          value: 'windows-x64',
                          label: t(
                            'config_management.visual.sections.network.antigravity_fingerprint_windows_x64'
                          ),
                        },
                        {
                          value: 'linux-x64',
                          label: t(
                            'config_management.visual.sections.network.antigravity_fingerprint_linux_x64'
                          ),
                        },
                      ]}
                      disabled={disabled}
                      ariaLabel={t(
                        'config_management.visual.sections.network.antigravity_fingerprint_profile'
                      )}
                      onChange={(antigravityFingerprintProfile) =>
                        onChange({ antigravityFingerprintProfile })
                      }
                    />
                  </FieldShell>
                </SectionGrid>
              </SectionSubsection>

              <SectionSubsection
                title={t('config_management.visual.sections.network.sensitive_words_title')}
                description={t(
                  'config_management.visual.sections.network.sensitive_words_description'
                )}
              >
                <SectionStack>
                  <FieldShell
                    label={t(
                      'config_management.visual.sections.network.devin_sensitive_words_label'
                    )}
                    hint={t('config_management.visual.sections.network.devin_sensitive_words_hint')}
                  >
                    <StringListEditor
                      value={values.devinSensitiveWords}
                      disabled={disabled}
                      placeholder={t(
                        'config_management.visual.sections.network.devin_sensitive_words_placeholder'
                      )}
                      inputAriaLabel={t(
                        'config_management.visual.sections.network.devin_sensitive_words_label'
                      )}
                      onChange={(devinSensitiveWords) => onChange({ devinSensitiveWords })}
                    />
                  </FieldShell>
                  <FieldShell
                    label={t(
                      'config_management.visual.sections.network.devin_sensitive_words_replace_label'
                    )}
                    hint={t(
                      'config_management.visual.sections.network.devin_sensitive_words_replace_hint'
                    )}
                  >
                    <SensitiveWordReplacementEditor
                      value={values.devinSensitiveWordsReplace}
                      disabled={disabled}
                      onChange={(devinSensitiveWordsReplace) =>
                        onChange({ devinSensitiveWordsReplace })
                      }
                    />
                  </FieldShell>
                  <FieldShell
                    label={t(
                      'config_management.visual.sections.network.antigravity_sensitive_words_label'
                    )}
                    hint={t(
                      'config_management.visual.sections.network.antigravity_sensitive_words_hint'
                    )}
                  >
                    <StringListEditor
                      value={values.antigravitySensitiveWords}
                      disabled={disabled}
                      placeholder={t(
                        'config_management.visual.sections.network.antigravity_sensitive_words_placeholder'
                      )}
                      inputAriaLabel={t(
                        'config_management.visual.sections.network.antigravity_sensitive_words_label'
                      )}
                      onChange={(antigravitySensitiveWords) =>
                        onChange({ antigravitySensitiveWords })
                      }
                    />
                  </FieldShell>
                  <FieldShell
                    label={t(
                      'config_management.visual.sections.network.antigravity_sensitive_words_replace_label'
                    )}
                    hint={t(
                      'config_management.visual.sections.network.antigravity_sensitive_words_replace_hint'
                    )}
                  >
                    <SensitiveWordReplacementEditor
                      value={values.antigravitySensitiveWordsReplace}
                      disabled={disabled}
                      onChange={(antigravitySensitiveWordsReplace) =>
                        onChange({ antigravitySensitiveWordsReplace })
                      }
                    />
                  </FieldShell>
                  <FieldShell
                    label={t(
                      'config_management.visual.sections.network.codebuddy_ai_sensitive_words_label'
                    )}
                    hint={t(
                      'config_management.visual.sections.network.codebuddy_ai_sensitive_words_hint'
                    )}
                  >
                    <StringListEditor
                      value={values.codebuddyAiSensitiveWords}
                      disabled={disabled}
                      placeholder={t(
                        'config_management.visual.sections.network.codebuddy_ai_sensitive_words_placeholder'
                      )}
                      inputAriaLabel={t(
                        'config_management.visual.sections.network.codebuddy_ai_sensitive_words_label'
                      )}
                      onChange={(codebuddyAiSensitiveWords) =>
                        onChange({ codebuddyAiSensitiveWords })
                      }
                    />
                  </FieldShell>
                </SectionStack>
              </SectionSubsection>
            </SectionStack>
          </ConfigSection>

          <ConfigSection
            id="qoder"
            ref={(node) => {
              sectionRefs.current.qoder = node;
            }}
            indexLabel="07"
            icon={<IconSatellite size={16} />}
            title={t('config_management.visual.sections.qoder.title')}
            description={t('config_management.visual.sections.qoder.description')}
          >
            <SectionStack>
              <SectionGrid>
                <ToggleRow
                  title={t('config_management.visual.sections.qoder.identity_guard')}
                  description={t('config_management.visual.sections.qoder.identity_guard_desc')}
                  checked={values.qoderIdentityGuard}
                  disabled={disabled}
                  onChange={(qoderIdentityGuard) => onChange({ qoderIdentityGuard })}
                />
                <ToggleRow
                  title={t('config_management.visual.sections.qoder.auto_checkin')}
                  description={t('config_management.visual.sections.qoder.auto_checkin_desc')}
                  checked={values.qoderAutoCheckin}
                  disabled={disabled}
                  onChange={(qoderAutoCheckin) => onChange({ qoderAutoCheckin })}
                />
                <FieldShell
                  label={t('config_management.visual.sections.qoder.queue_wait_mode')}
                  hint={t('config_management.visual.sections.qoder.queue_wait_mode_hint')}
                >
                  <Select
                    value={values.qoderQueueWaitMode}
                    options={[
                      {
                        value: 'visible',
                        label: t('config_management.visual.sections.qoder.queue_wait_mode_visible'),
                      },
                      {
                        value: 'fast',
                        label: t('config_management.visual.sections.qoder.queue_wait_mode_fast'),
                      },
                      {
                        value: 'wait',
                        label: t('config_management.visual.sections.qoder.queue_wait_mode_wait'),
                      },
                    ]}
                    disabled={disabled}
                    ariaLabel={t('config_management.visual.sections.qoder.queue_wait_mode')}
                    onChange={(qoderQueueWaitMode) => onChange({ qoderQueueWaitMode })}
                  />
                </FieldShell>
                <FieldShell
                  label={t('config_management.visual.sections.qoder.structured_tool_history')}
                  hint={t('config_management.visual.sections.qoder.structured_tool_history_hint')}
                >
                  <Select
                    value={values.qoderStructuredToolHistory}
                    options={[
                      {
                        value: 'auto',
                        label: t(
                          'config_management.visual.sections.qoder.structured_tool_history_auto'
                        ),
                      },
                      {
                        value: 'on',
                        label: t(
                          'config_management.visual.sections.qoder.structured_tool_history_on'
                        ),
                      },
                      {
                        value: 'off',
                        label: t(
                          'config_management.visual.sections.qoder.structured_tool_history_off'
                        ),
                      },
                    ]}
                    disabled={disabled}
                    ariaLabel={t('config_management.visual.sections.qoder.structured_tool_history')}
                    onChange={(qoderStructuredToolHistory) =>
                      onChange({ qoderStructuredToolHistory })
                    }
                  />
                </FieldShell>
              </SectionGrid>
              <SectionGrid>
                <Input
                  label={t('config_management.visual.sections.qoder.queue_max_rounds')}
                  type="number"
                  placeholder="3"
                  value={values.qoderQueueMaxRounds}
                  onChange={(e) => onChange({ qoderQueueMaxRounds: e.target.value })}
                  disabled={disabled}
                  hint={t('config_management.visual.sections.qoder.queue_max_rounds_hint')}
                  error={qoderQueueMaxRoundsError}
                />
                <Input
                  label={t('config_management.visual.sections.qoder.queue_max_wait_seconds')}
                  type="number"
                  placeholder="180"
                  value={values.qoderQueueMaxWaitSeconds}
                  onChange={(e) => onChange({ qoderQueueMaxWaitSeconds: e.target.value })}
                  disabled={disabled}
                  hint={t('config_management.visual.sections.qoder.queue_max_wait_seconds_hint')}
                  error={qoderQueueMaxWaitSecondsError}
                />
                <Input
                  label={t('config_management.visual.sections.qoder.queue_budget_seconds')}
                  type="number"
                  placeholder="600"
                  value={values.qoderQueueBudgetSeconds}
                  onChange={(e) => onChange({ qoderQueueBudgetSeconds: e.target.value })}
                  disabled={disabled}
                  hint={t('config_management.visual.sections.qoder.queue_budget_seconds_hint')}
                  error={qoderQueueBudgetSecondsError}
                />
                <Input
                  label={t('config_management.visual.sections.qoder.queue_jitter_seconds')}
                  type="number"
                  placeholder="2"
                  value={values.qoderQueueJitterSeconds}
                  onChange={(e) => onChange({ qoderQueueJitterSeconds: e.target.value })}
                  disabled={disabled}
                  hint={t('config_management.visual.sections.qoder.queue_jitter_seconds_hint')}
                  error={qoderQueueJitterSecondsError}
                />
              </SectionGrid>
              <SectionGrid>
                <Input
                  label={t('config_management.visual.sections.qoder.tool_result_keep_chars')}
                  type="number"
                  placeholder="2000"
                  value={values.qoderToolResultKeepChars}
                  onChange={(e) => onChange({ qoderToolResultKeepChars: e.target.value })}
                  disabled={disabled}
                  hint={t('config_management.visual.sections.qoder.tool_result_keep_chars_hint')}
                  error={qoderToolResultKeepCharsError}
                />
                <Input
                  label={t('config_management.visual.sections.qoder.tool_result_keep_tail')}
                  type="number"
                  placeholder="1"
                  value={values.qoderToolResultKeepTail}
                  onChange={(e) => onChange({ qoderToolResultKeepTail: e.target.value })}
                  disabled={disabled}
                  hint={t('config_management.visual.sections.qoder.tool_result_keep_tail_hint')}
                  error={qoderToolResultKeepTailError}
                />
                <Input
                  label={t('config_management.visual.sections.qoder.max_request_body_mb')}
                  type="number"
                  step="any"
                  placeholder="29"
                  value={values.qoderMaxRequestBodyMb}
                  onChange={(e) => onChange({ qoderMaxRequestBodyMb: e.target.value })}
                  disabled={disabled}
                  hint={t('config_management.visual.sections.qoder.max_request_body_mb_hint')}
                  error={qoderMaxRequestBodyMbError}
                />
                <Input
                  label={t('config_management.visual.sections.qoder.pacing_max_concurrency')}
                  type="number"
                  placeholder="0"
                  value={values.qoderPacingMaxConcurrency}
                  onChange={(e) => onChange({ qoderPacingMaxConcurrency: e.target.value })}
                  disabled={disabled}
                  hint={t('config_management.visual.sections.qoder.pacing_max_concurrency_hint')}
                  error={qoderPacingMaxConcurrencyError}
                />
                <Input
                  label={t('config_management.visual.sections.qoder.pacing_min_gap_ms')}
                  type="number"
                  placeholder="0"
                  value={values.qoderPacingMinGapMs}
                  onChange={(e) => onChange({ qoderPacingMinGapMs: e.target.value })}
                  disabled={disabled}
                  hint={t('config_management.visual.sections.qoder.pacing_min_gap_ms_hint')}
                  error={qoderPacingMinGapMsError}
                />
              </SectionGrid>
            </SectionStack>
          </ConfigSection>

          <ConfigSection
            id="quota"
            ref={(node) => {
              sectionRefs.current.quota = node;
            }}
            indexLabel="08"
            icon={<IconTimer size={16} />}
            title={t('config_management.visual.sections.quota.title')}
            description={t('config_management.visual.sections.quota.description')}
          >
            <SectionGrid>
              <ToggleRow
                title={t('config_management.visual.sections.quota.disable_cooling')}
                description={t('config_management.visual.sections.quota.disable_cooling_desc')}
                checked={values.disableCooling}
                disabled={disabled}
                onChange={(disableCooling) => onChange({ disableCooling })}
              />
              <ToggleRow
                title={t('config_management.visual.sections.quota.codex_model_level_cooling')}
                description={t(
                  'config_management.visual.sections.quota.codex_model_level_cooling_desc'
                )}
                checked={values.codexModelLevelCooling}
                disabled={disabled}
                onChange={(codexModelLevelCooling) => onChange({ codexModelLevelCooling })}
              />
              <ToggleRow
                title={t('config_management.visual.sections.quota.claude_model_level_cooling')}
                description={t(
                  'config_management.visual.sections.quota.claude_model_level_cooling_desc'
                )}
                checked={values.claudeModelLevelCooling}
                disabled={disabled}
                onChange={(claudeModelLevelCooling) => onChange({ claudeModelLevelCooling })}
              />
              <ToggleRow
                title={t('config_management.visual.sections.quota.switch_project')}
                description={t('config_management.visual.sections.quota.switch_project_desc')}
                checked={values.quotaSwitchProject}
                disabled={disabled}
                onChange={(quotaSwitchProject) => onChange({ quotaSwitchProject })}
              />
              <ToggleRow
                title={t('config_management.visual.sections.quota.switch_preview_model')}
                description={t('config_management.visual.sections.quota.switch_preview_model_desc')}
                checked={values.quotaSwitchPreviewModel}
                disabled={disabled}
                onChange={(quotaSwitchPreviewModel) => onChange({ quotaSwitchPreviewModel })}
              />
              <ToggleRow
                title={t('config_management.visual.sections.quota.antigravity_credits')}
                description={t(
                  'config_management.visual.sections.quota.antigravity_credits_desc'
                )}
                checked={values.quotaAntigravityCredits}
                disabled={disabled}
                onChange={(quotaAntigravityCredits) => onChange({ quotaAntigravityCredits })}
              />
            </SectionGrid>
          </ConfigSection>

          <ConfigSection
            id="streaming"
            ref={(node) => {
              sectionRefs.current.streaming = node;
            }}
            indexLabel="09"
            icon={<IconSatellite size={16} />}
            title={t('config_management.visual.sections.streaming.title')}
            description={t('config_management.visual.sections.streaming.description')}
          >
            <SectionStack>
              <SectionGrid>
                <FieldShell
                  label={t('config_management.visual.sections.streaming.keepalive_seconds')}
                  htmlFor={keepaliveInputId}
                  hint={t('config_management.visual.sections.streaming.keepalive_hint')}
                  hintId={keepaliveHintId}
                  error={keepaliveError}
                  errorId={keepaliveErrorId}
                >
                  <div className={styles.fieldControl}>
                    <input
                      id={keepaliveInputId}
                      className="input"
                      type="number"
                      placeholder="0"
                      value={values.streaming.keepaliveSeconds}
                      onChange={(e) =>
                        onChange({
                          streaming: {
                            ...values.streaming,
                            keepaliveSeconds: e.target.value,
                          },
                        })
                      }
                      disabled={disabled}
                    />
                    {isKeepaliveDisabled ? (
                      <span className={styles.inlinePill}>
                        {t('config_management.visual.sections.streaming.disabled')}
                      </span>
                    ) : null}
                  </div>
                </FieldShell>

                <Input
                  label={t('config_management.visual.sections.streaming.bootstrap_retries')}
                  type="number"
                  placeholder="1"
                  value={values.streaming.bootstrapRetries}
                  onChange={(e) =>
                    onChange({
                      streaming: {
                        ...values.streaming,
                        bootstrapRetries: e.target.value,
                      },
                    })
                  }
                  disabled={disabled}
                  hint={t('config_management.visual.sections.streaming.bootstrap_hint')}
                  error={bootstrapRetriesError}
                />
              </SectionGrid>

              <SectionGrid>
                <FieldShell
                  label={t('config_management.visual.sections.streaming.nonstream_keepalive')}
                  htmlFor={nonstreamKeepaliveInputId}
                  hint={t('config_management.visual.sections.streaming.nonstream_keepalive_hint')}
                  hintId={nonstreamKeepaliveHintId}
                  error={nonstreamKeepaliveError}
                  errorId={nonstreamKeepaliveErrorId}
                >
                  <div className={styles.fieldControl}>
                    <input
                      id={nonstreamKeepaliveInputId}
                      className="input"
                      type="number"
                      placeholder="0"
                      value={values.streaming.nonstreamKeepaliveInterval}
                      onChange={(e) =>
                        onChange({
                          streaming: {
                            ...values.streaming,
                            nonstreamKeepaliveInterval: e.target.value,
                          },
                        })
                      }
                      disabled={disabled}
                    />
                    {isNonstreamKeepaliveDisabled ? (
                      <span className={styles.inlinePill}>
                        {t('config_management.visual.sections.streaming.disabled')}
                      </span>
                    ) : null}
                  </div>
                </FieldShell>
              </SectionGrid>
            </SectionStack>
          </ConfigSection>

          <ConfigSection
            id="payload"
            ref={(node) => {
              sectionRefs.current.payload = node;
            }}
            indexLabel="10"
            icon={<IconCode size={16} />}
            title={t('config_management.visual.sections.payload.title')}
            description={t('config_management.visual.sections.payload.description')}
          >
            <SectionStack>
              <SectionSubsection
                title={t('config_management.visual.sections.payload.default_rules')}
                description={t('config_management.visual.sections.payload.default_rules_desc')}
              >
                <PayloadRulesEditor
                  value={values.payloadDefaultRules}
                  disabled={disabled}
                  onChange={handlePayloadDefaultRulesChange}
                />
              </SectionSubsection>

              <SectionSubsection
                title={t('config_management.visual.sections.payload.default_raw_rules')}
                description={t('config_management.visual.sections.payload.default_raw_rules_desc')}
              >
                <PayloadRulesEditor
                  value={values.payloadDefaultRawRules}
                  disabled={disabled}
                  rawJsonValues
                  onChange={handlePayloadDefaultRawRulesChange}
                />
              </SectionSubsection>

              <SectionSubsection
                title={t('config_management.visual.sections.payload.override_rules')}
                description={t('config_management.visual.sections.payload.override_rules_desc')}
              >
                <PayloadRulesEditor
                  value={values.payloadOverrideRules}
                  disabled={disabled}
                  protocolFirst
                  onChange={handlePayloadOverrideRulesChange}
                />
              </SectionSubsection>

              <SectionSubsection
                title={t('config_management.visual.sections.payload.override_raw_rules')}
                description={t('config_management.visual.sections.payload.override_raw_rules_desc')}
              >
                <PayloadRulesEditor
                  value={values.payloadOverrideRawRules}
                  disabled={disabled}
                  protocolFirst
                  rawJsonValues
                  onChange={handlePayloadOverrideRawRulesChange}
                />
              </SectionSubsection>

              <SectionSubsection
                title={t('config_management.visual.sections.payload.filter_rules')}
                description={t('config_management.visual.sections.payload.filter_rules_desc')}
              >
                <PayloadFilterRulesEditor
                  value={values.payloadFilterRules}
                  disabled={disabled}
                  onChange={handlePayloadFilterRulesChange}
                />
              </SectionSubsection>

              <SectionSubsection
                title={t('config_management.visual.sections.payload.replace_rules')}
                description={t('config_management.visual.sections.payload.replace_rules_desc')}
              >
                <PayloadReplaceRulesEditor
                  value={values.payloadReplaceRules}
                  disabled={disabled}
                  onChange={handlePayloadReplaceRulesChange}
                />
              </SectionSubsection>
            </SectionStack>
          </ConfigSection>
        </div>
      </div>
    </div>
  );
}
