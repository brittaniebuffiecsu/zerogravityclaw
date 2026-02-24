import React, { useState } from 'react';
import { Crown, KeyRound, Save, Settings, Shield, Sparkles, Volume2 } from 'lucide-react';
import type { UseWebSocketReturn } from '../../hooks/useWebSocket';
import type { Settings as AppSettings, PlanDefinition, PlanId } from '../../types';

interface SettingsTabProps {
  ws: UseWebSocketReturn;
}

type SettingsSection = 'general' | 'api' | 'voice' | 'activation' | 'privacy';

const sections: Array<{ id: SettingsSection; name: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'general', name: 'General', icon: Settings },
  { id: 'api', name: 'API Keys', icon: KeyRound },
  { id: 'voice', name: 'Voice', icon: Volume2 },
  { id: 'activation', name: 'Plans + Godmode', icon: Crown },
  { id: 'privacy', name: 'Safety', icon: Shield }
];

const EMPTY_API_KEYS: AppSettings['apiKeys'] = {
  groq: '',
  telegram: '',
  openRouter: '',
  openai: '',
  anthropic: '',
  gemini: '',
  perplexity: '',
  huggingFace: '',
  moonshot: '',
  github: '',
  elevenLabs: '',
  licenseKey: ''
};

const formatPlanPrice = (plan: PlanDefinition): string => {
  if (plan.oneTimeUsd) return `$${plan.oneTimeUsd} one-time`;
  if (typeof plan.monthlyUsd === 'number') return `$${plan.monthlyUsd}/mo`;
  return 'Contact sales';
};

const formatPlanId = (value: string): string => value.slice(0, 1).toUpperCase() + value.slice(1);

const validGodmodeKey = (value: string): boolean =>
  /^ZERO-GOD-[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(value) || /^ZERO-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(value);

export const SettingsTab: React.FC<SettingsTabProps> = ({ ws }) => {
  const [activeSection, setActiveSection] = useState<SettingsSection>('activation');
  const [saved, setSaved] = useState(false);
  const [notice, setNotice] = useState<string>('');
  const [noticeError, setNoticeError] = useState(false);
  const [licenseKeyDraft, setLicenseKeyDraft] = useState<string | null>(null);
  const [planDraft, setPlanDraft] = useState<PlanId | null>(null);

  const settings = ws.settings;
  const entitlements = settings?.entitlements;
  const planCatalog = (entitlements?.purchase?.plans || []) as PlanDefinition[];
  const subscription = settings?.subscription;
  const resolvedPlan = (entitlements?.plan || subscription?.plan || 'free') as PlanId;
  const selectedPlan = planDraft ?? resolvedPlan;
  const localLicenseKey = licenseKeyDraft ?? (settings?.apiKeys?.licenseKey || '');

  const isGodmodeActive = Boolean(entitlements?.isGodMode);
  const appStoreCompliant = Boolean(entitlements?.appStoreCompliant ?? subscription?.appStoreCompliant);
  const lockedFeatures = Array.isArray(entitlements?.lockedFeatures) ? entitlements.lockedFeatures.slice(0, 16) : [];

  const applySettingsPatch = (patch: Partial<AppSettings>, successMessage: string): void => {
    ws.updateSettings(patch);
    setSaved(true);
    setNoticeError(false);
    setNotice(successMessage);
    window.setTimeout(() => setSaved(false), 1800);
  };

  const handleActivateGodmode = (): void => {
    const normalized = String(localLicenseKey || '').trim().toUpperCase();
    if (!validGodmodeKey(normalized)) {
      setNoticeError(true);
      setNotice('Invalid key format. Use ZERO-GOD-XXXX-XXXX or ZERO-XXXX-XXXX-XXXX.');
      return;
    }

    applySettingsPatch(
      {
        apiKeys: {
          ...EMPTY_API_KEYS,
          ...(settings?.apiKeys || {}),
          licenseKey: normalized
        },
        subscription: {
          ...(subscription || {
            plan: 'free',
            appStoreCompliant: true,
            godModePurchaseUrl: 'https://zerogravityclaw.com/godmode',
            godModeDownloadUrl: 'https://zerogravityclaw.com/downloads/godmode'
          }),
          plan: 'godmode'
        }
      },
      'Godmode key saved.'
    );
    setLicenseKeyDraft(normalized);
    setPlanDraft('godmode');
  };

  const handleSwitchPlan = (): void => {
    applySettingsPatch(
      {
        subscription: {
          ...(subscription || {
            appStoreCompliant: true,
            godModePurchaseUrl: 'https://zerogravityclaw.com/godmode',
            godModeDownloadUrl: 'https://zerogravityclaw.com/downloads/godmode'
          }),
          plan: selectedPlan
        }
      },
      `Plan switched to ${formatPlanId(selectedPlan)}.`
    );
  };

  const handleToggleAppStoreCompliant = (): void => {
    applySettingsPatch(
      {
        subscription: {
          ...(subscription || {
            plan: 'free',
            godModePurchaseUrl: 'https://zerogravityclaw.com/godmode',
            godModeDownloadUrl: 'https://zerogravityclaw.com/downloads/godmode'
          }),
          appStoreCompliant: !appStoreCompliant
        }
      },
      `App Store-safe mode ${!appStoreCompliant ? 'enabled' : 'disabled'}.`
    );
  };

  const renderGeneralSection = () => (
    <div className="space-y-4">
      <div className="glass-badge rounded-xl p-4">
        <p className="text-white/60 text-xs uppercase tracking-[0.14em]">Build</p>
        <p className="text-white font-semibold mt-1">{entitlements?.buildType || 'personal'} build</p>
      </div>
      <div className="glass-badge rounded-xl p-4">
        <p className="text-white/60 text-xs uppercase tracking-[0.14em]">Current Plan</p>
        <p className="text-white font-semibold mt-1">{entitlements?.planName || formatPlanId(selectedPlan)}</p>
      </div>
      <div className="glass-badge rounded-xl p-4">
        <p className="text-white/60 text-xs uppercase tracking-[0.14em]">Distribution Mode</p>
        <p className="text-white font-semibold mt-1">{appStoreCompliant ? 'App Store-safe' : 'Direct mode'}</p>
        <button
          type="button"
          onClick={handleToggleAppStoreCompliant}
          className="mt-3 rounded-lg px-3 py-2 text-sm ghost-button btn-spring"
        >
          Toggle Mode
        </button>
      </div>
    </div>
  );

  const renderApiSection = () => (
    <div className="space-y-4">
      {[
        ['OpenAI', settings?.apiKeys?.openai],
        ['Groq', settings?.apiKeys?.groq],
        ['Anthropic', settings?.apiKeys?.anthropic],
        ['Google Gemini', settings?.apiKeys?.gemini],
        ['ElevenLabs', settings?.apiKeys?.elevenLabs]
      ].map(([label, value]) => {
        const present = Boolean(String(value || '').trim());
        return (
          <div key={label} className="glass-badge rounded-xl p-4 flex items-center justify-between gap-4">
            <div>
              <p className="text-white/85 font-semibold">{label}</p>
              <p className="text-white/50 text-xs mt-1">{present ? 'Key configured' : 'Key missing'}</p>
            </div>
            <span className={`text-xs px-2 py-1 rounded-full border ${present ? 'text-emerald-200 border-emerald-300/40 bg-emerald-500/10' : 'text-rose-200 border-rose-300/40 bg-rose-500/10'}`}>
              {present ? 'ready' : 'needs key'}
            </span>
          </div>
        );
      })}
      <p className="text-white/45 text-xs">
        API keys are managed through dashboard settings sync. This panel reflects current backend state.
      </p>
    </div>
  );

  const renderVoiceSection = () => {
    const voice = settings?.personality?.voice;
    return (
      <div className="space-y-4">
        <div className="glass-badge rounded-xl p-4">
          <p className="text-white/60 text-xs uppercase tracking-[0.14em]">Voice Status</p>
          <p className="text-white font-semibold mt-1">{voice?.enabled ? 'Enabled' : 'Disabled'}</p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div className="glass-badge rounded-xl p-4">
            <p className="text-white/60 text-xs uppercase tracking-[0.14em]">Speed</p>
            <p className="text-white font-semibold mt-1">{voice?.speed ?? 1}</p>
          </div>
          <div className="glass-badge rounded-xl p-4">
            <p className="text-white/60 text-xs uppercase tracking-[0.14em]">Pitch</p>
            <p className="text-white font-semibold mt-1">{voice?.pitch ?? 0}</p>
          </div>
          <div className="glass-badge rounded-xl p-4">
            <p className="text-white/60 text-xs uppercase tracking-[0.14em]">Style</p>
            <p className="text-white font-semibold mt-1">{voice?.style || 'Default'}</p>
          </div>
        </div>
      </div>
    );
  };

  const renderActivationSection = () => (
    <div className="space-y-5">
      <div className="glass-badge rounded-xl p-4">
        <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="text-white/60 text-xs uppercase tracking-[0.14em]">Plan Selection</p>
            <p className="text-white font-semibold mt-1">
              {entitlements?.planName || formatPlanId(selectedPlan)}
            </p>
          </div>
          <div className="flex flex-col md:flex-row gap-2 w-full md:w-auto">
            <select
              value={selectedPlan}
              onChange={(event) => setPlanDraft(event.target.value as PlanId)}
              className="rounded-xl bg-white/5 border border-white/15 text-white px-3 py-2 min-w-[180px]"
            >
              {(planCatalog.length ? planCatalog : [{ id: 'free', name: 'Free' } as PlanDefinition]).map((plan) => (
                <option key={plan.id} value={plan.id} className="bg-[#1a1121]">
                  {plan.name}
                </option>
              ))}
            </select>
            <button type="button" onClick={handleSwitchPlan} className="primary-button btn-spring rounded-xl px-4 py-2 text-sm font-semibold">
              Switch Plan
            </button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-3">
        {(planCatalog.length ? planCatalog : [{ id: 'free', name: 'Free', audience: '', summary: '', features: [] } as PlanDefinition]).map((plan) => {
          const active = (entitlements?.plan || selectedPlan) === plan.id;
          return (
            <article
              key={plan.id}
              className={`rounded-xl p-4 border ${active ? 'border-cyan-300/50 bg-cyan-500/10' : 'border-white/15 bg-white/5'}`}
            >
              <div className="flex items-center justify-between gap-3">
                <h4 className="text-white font-semibold">{plan.name}</h4>
                <span className={`text-xs px-2 py-1 rounded-full border ${active ? 'text-cyan-100 border-cyan-300/50 bg-cyan-500/15' : 'text-white/60 border-white/20 bg-white/5'}`}>
                  {active ? 'active' : 'available'}
                </span>
              </div>
              <p className="text-amber-200 text-sm font-semibold mt-2">{formatPlanPrice(plan)}</p>
              <p className="text-white/60 text-xs mt-1">{plan.summary}</p>
              <p className="text-white/45 text-xs mt-2">{(plan.features || []).slice(0, 5).join(' • ')}</p>
            </article>
          );
        })}
      </div>

      <div className="glass-badge rounded-xl p-4">
        <p className="text-white/60 text-xs uppercase tracking-[0.14em]">Godmode Activation</p>
        <div className="flex flex-col md:flex-row gap-2 mt-2">
          <input
            type="text"
            value={localLicenseKey}
            onChange={(event) => setLicenseKeyDraft(event.target.value)}
            placeholder="ZERO-GOD-XXXX-XXXX"
            className="rounded-xl bg-white/5 border border-white/15 text-white px-3 py-2 flex-1 font-mono tracking-wide"
          />
          <button type="button" onClick={handleActivateGodmode} className="primary-button btn-spring rounded-xl px-4 py-2 text-sm font-semibold">
            Activate Key
          </button>
        </div>
        <div className="flex flex-wrap gap-2 mt-3">
          <button
            type="button"
            onClick={() => window.open(entitlements?.purchase?.godModePurchaseUrl || subscription?.godModePurchaseUrl || 'https://zerogravityclaw.com/godmode', '_blank')}
            className="ghost-button btn-spring rounded-lg px-3 py-2 text-xs"
          >
            Buy Godmode
          </button>
          <button
            type="button"
            onClick={() => window.open(entitlements?.purchase?.godModeDownloadUrl || subscription?.godModeDownloadUrl || 'https://zerogravityclaw.com/downloads/godmode', '_blank')}
            className="ghost-button btn-spring rounded-lg px-3 py-2 text-xs"
          >
            Download Godmode Build
          </button>
        </div>
        {isGodmodeActive ? (
          <p className="text-emerald-300 text-xs mt-3">Godmode entitlement active.</p>
        ) : null}
      </div>

      <div className="glass-badge rounded-xl p-4">
        <div className="flex items-center justify-between gap-3">
          <p className="text-white/60 text-xs uppercase tracking-[0.14em]">Locked Features</p>
          <span className="text-white/70 text-xs">{lockedFeatures.length}</span>
        </div>
        <div className="mt-3 space-y-2 max-h-[240px] overflow-y-auto pr-1">
          {lockedFeatures.length > 0 ? (
            lockedFeatures.map((item) => (
              <div key={`${item.feature}-${item.requiredPlan || ''}`} className="rounded-lg border border-white/15 bg-white/5 px-3 py-2">
                <div className="flex items-center justify-between gap-3">
                  <p className="text-sm text-white/90">{item.feature.replace(/_/g, ' ')}</p>
                  <span className="text-[11px] rounded-full border border-rose-300/40 bg-rose-500/10 text-rose-200 px-2 py-0.5">
                    {item.requiredPlan || 'upgrade'}
                  </span>
                </div>
                <p className="text-xs text-white/55 mt-1">{item.reason}</p>
              </div>
            ))
          ) : (
            <p className="text-xs text-emerald-200">No locked features in this build/plan.</p>
          )}
        </div>
      </div>
    </div>
  );

  const renderPrivacySection = () => (
    <div className="space-y-4">
      <div className="glass-badge rounded-xl p-4">
        <p className="text-white/60 text-xs uppercase tracking-[0.14em]">Guardrails</p>
        <p className="text-white/80 text-sm mt-1">Destructive actions remain permission-gated by backend safety checks.</p>
      </div>
      <div className="glass-badge rounded-xl p-4">
        <p className="text-white/60 text-xs uppercase tracking-[0.14em]">Data Safety</p>
        <p className="text-white/80 text-sm mt-1">Run regular backups before enabling high-privilege automation flows.</p>
      </div>
    </div>
  );

  const renderSection = () => {
    switch (activeSection) {
      case 'general':
        return renderGeneralSection();
      case 'api':
        return renderApiSection();
      case 'voice':
        return renderVoiceSection();
      case 'activation':
        return renderActivationSection();
      case 'privacy':
      default:
        return renderPrivacySection();
    }
  };

  return (
    <div className="flex flex-col md:flex-row gap-6 h-full">
      <aside className="w-full md:w-72 shrink-0">
        <div className="glass-card p-3 rounded-2xl space-y-1">
          {sections.map((section) => {
            const Icon = section.icon;
            const active = section.id === activeSection;
            return (
              <button
                key={section.id}
                type="button"
                onClick={() => setActiveSection(section.id)}
                className={`w-full px-4 py-3 rounded-xl text-left transition-all flex items-center gap-3 btn-spring ${
                  active ? 'active-glow text-white' : 'text-white/60 hover:text-white hover:bg-white/5'
                }`}
              >
                <Icon className={`w-4 h-4 ${active ? 'text-pink-300' : 'text-white/45'}`} />
                <span className="font-semibold text-sm">{section.name}</span>
              </button>
            );
          })}
        </div>
      </aside>

      <section className="flex-1">
        <div className="glass-card p-6 md:p-8 rounded-3xl min-h-[520px]">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3 mb-6">
            <div>
              <p className="kicker-text">Configuration</p>
              <h3 className="gradient-text text-2xl font-black mt-1">Settings + Monetization Controls</h3>
            </div>
            <button
              type="button"
              onClick={() => applySettingsPatch({}, 'Settings synced.')}
              className={`px-5 py-2.5 rounded-xl flex items-center gap-2 font-bold transition-all btn-spring ${
                saved ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/30' : 'primary-button'
              }`}
            >
              <Save className="w-4 h-4" />
              {saved ? 'Saved' : 'Sync'}
            </button>
          </div>

          {notice ? (
            <div className={`rounded-lg border px-3 py-2 text-xs mb-4 ${noticeError ? 'border-rose-300/40 bg-rose-500/10 text-rose-200' : 'border-cyan-300/35 bg-cyan-500/10 text-cyan-100'}`}>
              {notice}
            </div>
          ) : null}

          {renderSection()}

          <div className="mt-6 pt-5 border-t border-white/10 flex items-start gap-2 text-white/55 text-xs">
            <Sparkles className="w-4 h-4 mt-0.5 shrink-0" />
            <p>
              Public build can keep App Store-safe mode enabled while still exposing upgrade paths. Direct Godmode builds can disable App Store-safe mode for full local-power tooling.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
};
