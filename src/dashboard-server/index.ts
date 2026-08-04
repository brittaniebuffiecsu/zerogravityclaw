import express from 'express';
import { WebSocketServer, WebSocket } from 'ws';
import cors from 'cors';
import { exec } from 'child_process';
import { promisify } from 'util';
import {
  AgentOrchestrator, VoiceSynthesizer, MacIntegration, SkillsManager,
  TaskManager, ModelRouter, MemoryManager, MonitoringSystem, AutomationEngine, MoneyMaker, PersonalIntelligence, InboxPowerSuite
} from './core/index.js';
import { updateSettings, getSettings } from '../dashboard/settings.js';
import { getFeatureLockReason, hasFeature, resolveEntitlements, validateGodModeKey, type FeatureKey } from '../subscription.js';
import { hubChannel } from '../channels/hub.js';
import { commsHub } from '../comms/hub.js';
import { hermesBridge } from '../hermes-bridge.js';
import { runFullOptimization } from '../mac-optimizer.js';
import { errorMessage, logError, logWarning } from '../errors.js';

const DEFAULT_PORT = Number(process.env.PORT) || 3333;
const DEFAULT_BASE_URL = process.env.DASHBOARD_PUBLIC_URL || `http://localhost:${DEFAULT_PORT}`;
const execAsync = promisify(exec);

function resolveBaseUrl(req?: express.Request): string {
  if (process.env.DASHBOARD_PUBLIC_URL) return process.env.DASHBOARD_PUBLIC_URL;
  if (!req) return DEFAULT_BASE_URL;
  const host = req.get('host');
  if (!host) return DEFAULT_BASE_URL;
  return `${req.protocol}://${host}`;
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' ? (value as Record<string, unknown>) : {};
}

function asString(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function asBoolean(value: unknown): boolean {
  return Boolean(value);
}

function escapeAppleScript(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\n/g, '\\n');
}

export function setupKimiDashboard(app: express.Express, server: import('http').Server) {
  const wss = new WebSocketServer({ server, path: '/ws' });

  app.use(cors());
  app.use(express.json());

  const memory = new MemoryManager();
  const modelRouter = new ModelRouter();
  const taskManager = new TaskManager();
  const monitoring = new MonitoringSystem();
  const voice = new VoiceSynthesizer();
  const automation = new AutomationEngine();
  const macIntegration = new MacIntegration();
  const moneyMaker = new MoneyMaker();
  const skills = new SkillsManager();
  const personalHub = new PersonalIntelligence();
  const inboxSuite = new InboxPowerSuite();
  const orchestrator = new AgentOrchestrator(memory, taskManager, modelRouter, monitoring, 80);

  monitoring.start();
  commsHub.registerChannel(hubChannel);

  const buildSettingsPayload = () => {
    const settings = getSettings() as any;
    return {
      ...settings,
      entitlements: resolveEntitlements()
    };
  };

  const featureErrorPayload = (feature: FeatureKey) => ({
    error: `Feature locked: ${getFeatureLockReason(feature)}`,
    feature,
    entitlements: resolveEntitlements()
  });

  const syncPersonalHub = async (baseUrl: string) => {
    try {
      const installedApps = await macIntegration.getInstalledApps();
      personalHub.updateInstalledApps(installedApps);
    } catch (error) {
      logWarning('dashboard-server', `Could not refresh installed apps: ${errorMessage(error)}`);
    }
    const snapshot = await personalHub.sync(
      {
        tasks: taskManager.getAllTasks(),
        agents: orchestrator.getAllAgents()
      },
      baseUrl
    );
    const inboxPremium = inboxSuite.syncFromEmails(snapshot.reviewEmails || []);
    return {
      ...snapshot,
      inboxSuite: inboxPremium,
    };
  };

  const buildDigestText = (snapshot: Awaited<ReturnType<typeof syncPersonalHub>>): string => {
    const lines: string[] = [];
    lines.push(`Mood: ${snapshot.mood.score} (${snapshot.mood.label}, trend: ${snapshot.mood.trend})`);
    lines.push(`Productivity: ${snapshot.productivity.score} (${snapshot.productivity.focusMinutes} focus min)`);
    lines.push('');
    lines.push('Top recommendations:');
    for (const item of snapshot.recommendations.slice(0, 5)) {
      lines.push(`- ${item}`);
    }
    lines.push('');
    lines.push('Upcoming calendar:');
    for (const event of snapshot.calendarEvents.slice(0, 5)) {
      lines.push(`- ${event.title} @ ${new Date(event.startsAt).toLocaleString()}`);
    }
    lines.push('');
    lines.push('Priority email review:');
    for (const email of snapshot.reviewEmails.slice(0, 5)) {
      lines.push(`- ${email.subject} (${email.reason})`);
    }
    return lines.join('\n');
  };

  const runAppleNotesDigest = async (snapshot: Awaited<ReturnType<typeof syncPersonalHub>>) => {
    const notesConnector = personalHub.getConnectorByType('apple_notes');
    const folder = asString(notesConnector?.config.defaultFolder) || 'ZeroGravityClaw';
    const title = `ZGC Daily Digest ${new Date().toLocaleDateString()}`;
    const body = buildDigestText(snapshot);
    const script = `
      tell application "Notes"
        set folderName to "${escapeAppleScript(folder)}"
        set noteTitle to "${escapeAppleScript(title)}"
        set noteBody to "${escapeAppleScript(body)}"
        set targetAccount to first account
        set targetFolder to missing value
        repeat with f in folders of targetAccount
          if name of f is folderName then set targetFolder to f
        end repeat
        if targetFolder is missing value then
          set targetFolder to make new folder at targetAccount with properties {name: folderName}
        end if
        make new note at targetFolder with properties {name: noteTitle, body: noteBody}
      end tell
    `;
    await execAsync(`osascript <<'APPLESCRIPT'\n${script}\nAPPLESCRIPT`);
  };

  const runNotionDigest = async (snapshot: Awaited<ReturnType<typeof syncPersonalHub>>) => {
    const notionConnector = personalHub.getConnectorByType('notion_api');
    if (!notionConnector) {
      throw new Error('Notion connector is missing.');
    }
    const notionToken = asString(notionConnector.config.notionToken);
    const databaseId = asString(notionConnector.config.databaseId);
    if (!notionToken || !databaseId) {
      throw new Error('Notion connector requires notionToken and databaseId.');
    }

    const dbResponse = await fetch(`https://api.notion.com/v1/databases/${databaseId}`, {
      headers: {
        Authorization: `Bearer ${notionToken}`,
        'Notion-Version': '2022-06-28'
      }
    });
    if (!dbResponse.ok) {
      const errorText = await dbResponse.text();
      throw new Error(`Notion database lookup failed: ${errorText}`);
    }

    const databasePayload = asRecord(await dbResponse.json());
    const properties = asRecord(databasePayload.properties);
    const titleProperty = Object.entries(properties).find(([, value]) => asRecord(value).type === 'title')?.[0];
    if (!titleProperty) {
      throw new Error('No title property found in Notion database.');
    }

    const pageTitle = `ZGC Digest ${new Date().toLocaleDateString()}`;
    const digestText = buildDigestText(snapshot);

    const createPageResponse = await fetch('https://api.notion.com/v1/pages', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${notionToken}`,
        'Notion-Version': '2022-06-28',
        'content-type': 'application/json'
      },
      body: JSON.stringify({
        parent: { database_id: databaseId },
        properties: {
          [titleProperty]: {
            title: [
              {
                text: { content: pageTitle }
              }
            ]
          }
        },
        children: [
          {
            object: 'block',
            type: 'paragraph',
            paragraph: {
              rich_text: [
                {
                  type: 'text',
                  text: { content: digestText.slice(0, 1900) }
                }
              ]
            }
          }
        ]
      })
    });

    if (!createPageResponse.ok) {
      const errorText = await createPageResponse.text();
      throw new Error(`Notion page create failed: ${errorText}`);
    }

    return createPageResponse.json();
  };

  app.get('/api/agents', (req, res) => res.json(orchestrator.getAllAgents()));
  app.post('/api/agents', (req, res) => {
    try { const agent = orchestrator.createAgent(req.body.name, req.body.agent_type, req.body.system_prompt); res.json(agent); }
    catch (error) { res.status(400).json({ error: (error as Error).message }); }
  });
  app.delete('/api/agents/:id', (req, res) => { orchestrator.deleteAgent(req.params.id); res.json({ success: true }); });

  app.get('/api/tasks', (req, res) => res.json(taskManager.getAllTasks()));
  app.post('/api/tasks', (req, res) => { const task = taskManager.createTask(req.body.description, req.body.priority, req.body.agent_id); res.json(task); });

  app.get('/api/skills', (req, res) => res.json(skills.getAllSkills()));
  app.post('/api/skills/:id/toggle', (req, res) => { const enabled = skills.toggleSkill(req.params.id); res.json({ enabled }); });

  app.get('/api/metrics', (req, res) => res.json(monitoring.getMetrics()));
  app.get('/api/money/stats', (req, res) => res.json(moneyMaker.getStats()));
  app.get('/api/money/opportunities', (req, res) => res.json(moneyMaker.getOpportunities()));
  app.get('/api/voices', (req, res) => res.json(voice.getVoices()));
  app.get('/api/personal/hub', async (req, res) => {
    try {
      const snapshot = await syncPersonalHub(resolveBaseUrl(req));
      res.json(snapshot);
    } catch (error) {
      res.status(500).json({ error: (error as Error).message });
    }
  });
  app.post('/api/personal/sync', async (req, res) => {
    try {
      const snapshot = await syncPersonalHub(resolveBaseUrl(req));
      res.json(snapshot);
    } catch (error) {
      res.status(500).json({ error: (error as Error).message });
    }
  });
  app.get('/api/personal/connectors', (req, res) => res.json(personalHub.getConnectors()));
  app.get('/api/personal/inbox-suite', (_req, res) => {
    res.json(inboxSuite.getSnapshot());
  });
  app.post('/api/personal/inbox-suite/sync', async (req, res) => {
    try {
      const snapshot = await syncPersonalHub(resolveBaseUrl(req));
      res.json((snapshot as any).inboxSuite || inboxSuite.getSnapshot());
    } catch (error) {
      res.status(500).json({ error: (error as Error).message });
    }
  });
  app.post('/api/personal/inbox-suite/rules', (req, res) => {
    try {
      const payload = asRecord(req.body);
      const matcher = asRecord(payload.matcher);
      const rule = inboxSuite.upsertRule({
        id: asString(payload.id) || undefined,
        name: asString(payload.name) || 'Inbox rule',
        enabled: typeof payload.enabled === 'boolean' ? payload.enabled : undefined,
        matcher: {
          senderIncludes: asString(matcher.senderIncludes),
          subjectIncludes: asString(matcher.subjectIncludes),
          tag: asString(matcher.tag),
          olderThanDays: Number(matcher.olderThanDays) || undefined,
          minImportance: Number(matcher.minImportance) || undefined,
        },
        action: asString(payload.action) as any,
        keepCount: Number(payload.keepCount) || undefined,
      });
      res.json({ ok: true, rule, snapshot: inboxSuite.getSnapshot() });
    } catch (error) {
      res.status(400).json({ error: (error as Error).message });
    }
  });
  app.put('/api/personal/inbox-suite/rules/:id/toggle', (req, res) => {
    const enabled = asBoolean(req.body?.enabled);
    const rule = inboxSuite.toggleRule(req.params.id, enabled);
    if (!rule) {
      res.status(404).json({ error: 'Rule not found' });
      return;
    }
    res.json({ ok: true, rule, snapshot: inboxSuite.getSnapshot() });
  });
  app.delete('/api/personal/inbox-suite/rules/:id', (req, res) => {
    const deleted = inboxSuite.deleteRule(req.params.id);
    if (!deleted) {
      res.status(404).json({ error: 'Rule not found' });
      return;
    }
    res.json({ ok: true, snapshot: inboxSuite.getSnapshot() });
  });
  app.post('/api/personal/inbox-suite/screener', (req, res) => {
    const sender = asString(req.body?.sender);
    const decision = asString(req.body?.decision);
    if (!sender) {
      res.status(400).json({ error: 'sender is required' });
      return;
    }
    if (decision !== 'allow' && decision !== 'block') {
      res.status(400).json({ error: "decision must be 'allow' or 'block'" });
      return;
    }
    const profile = inboxSuite.resolveSenderDecision(sender, decision);
    personalHub.triggerOutboundWebhooks('inbox_suite_screener', { sender, decision, profile });
    res.json({ ok: true, profile, snapshot: inboxSuite.getSnapshot() });
  });
  app.post('/api/personal/inbox-suite/actions', (req, res) => {
    const action = asString(req.body?.action);
    const sender = asString(req.body?.sender);
    const keepCount = Number(req.body?.keepCount) || undefined;
    const note = asString(req.body?.note);
    const itemIds = Array.isArray(req.body?.itemIds)
      ? req.body.itemIds.map((id: unknown) => asString(id)).filter(Boolean)
      : [];

    if (!action) {
      res.status(400).json({ error: 'action is required' });
      return;
    }

    try {
      const result = inboxSuite.applyManualAction({
        action: action as any,
        sender,
        keepCount,
        itemIds,
        note,
      });
      personalHub.triggerOutboundWebhooks('inbox_suite_action', {
        action,
        sender,
        keepCount,
        itemIds: result.affectedIds,
      });
      res.json({ ok: true, result, snapshot: inboxSuite.getSnapshot() });
    } catch (error) {
      res.status(400).json({ error: (error as Error).message });
    }
  });
  app.post('/api/personal/connectors', (req, res) => {
    try {
      const payload = asRecord(req.body);
      const connector = personalHub.upsertConnector({
        id: asString(payload.id) || undefined,
        name: asString(payload.name),
        type: asString(payload.type) as any,
        enabled: typeof payload.enabled === 'boolean' ? payload.enabled : undefined,
        config: asRecord(payload.config) as Record<string, string>
      });
      res.json(connector);
    } catch (error) {
      res.status(400).json({ error: (error as Error).message });
    }
  });
  app.put('/api/personal/connectors/:id/toggle', (req, res) => {
    const connector = personalHub.toggleConnector(req.params.id, asBoolean(req.body?.enabled));
    if (!connector) {
      res.status(404).json({ error: 'Connector not found' });
      return;
    }
    res.json(connector);
  });
  app.delete('/api/personal/connectors/:id', (req, res) => {
    const deleted = personalHub.deleteConnector(req.params.id);
    if (!deleted) {
      res.status(404).json({ error: 'Connector not found' });
      return;
    }
    res.json({ ok: true });
  });
  app.get('/api/personal/apps', async (_req, res) => {
    try {
      const installedApps = await macIntegration.getInstalledApps();
      personalHub.updateInstalledApps(installedApps);
      res.json(personalHub.getMacApps());
    } catch (error) {
      res.status(500).json({ error: (error as Error).message });
    }
  });
  app.put('/api/personal/apps/:id/connect', (req, res) => {
    const updated = personalHub.markAppConnected(req.params.id, asBoolean(req.body?.connected));
    if (!updated) {
      res.status(404).json({ error: 'App not found' });
      return;
    }
    res.json(updated);
  });
  app.post('/api/personal/mood-checkin', async (req, res) => {
    const score = Number(req.body?.score);
    personalHub.recordMoodCheckIn(Number.isFinite(score) ? score : 50, asString(req.body?.note));
    const snapshot = await syncPersonalHub(resolveBaseUrl(req));
    res.json(snapshot);
  });
  app.get('/api/personal/workflows', async (_req, res) => {
    const snapshot = await syncPersonalHub(DEFAULT_BASE_URL);
    const workflows = [
      {
        id: 'notes_daily_digest',
        name: 'Apple Notes Daily Digest',
        ready: Boolean(personalHub.getConnectorByType('apple_notes')),
        description: 'Create a daily ZGC summary note inside Apple Notes.'
      },
      {
        id: 'notion_daily_digest',
        name: 'Notion Daily Digest',
        ready: Boolean(personalHub.getConnectorByType('notion_api')?.config.notionToken) && Boolean(personalHub.getConnectorByType('notion_api')?.config.databaseId),
        description: 'Create a digest page in your configured Notion database.'
      },
      {
        id: 'albert_quick_capture',
        name: 'Albert/Alfred Quick Capture',
        ready: Boolean(personalHub.getConnectorByType('albert_launcher')?.config.webhookToken),
        description: 'Trigger ZGC commands directly from launcher keywords.'
      }
    ];
    res.json({
      workflows,
      webhookEndpoints: snapshot.webhookEndpoints
    });
  });
  app.post('/api/personal/workflows/:id/run', async (req, res) => {
    if (!hasFeature('automations')) {
      res.status(403).json(featureErrorPayload('automations'));
      return;
    }

    const workflowId = asString(req.params.id);
    const snapshot = await syncPersonalHub(resolveBaseUrl(req));

    try {
      if (workflowId === 'notes_daily_digest') {
        await runAppleNotesDigest(snapshot);
        res.json({ ok: true, message: 'Apple Notes digest created.' });
        return;
      }
      if (workflowId === 'notion_daily_digest') {
        const notionResponse = await runNotionDigest(snapshot);
        res.json({ ok: true, message: 'Notion digest created.', notionResponse });
        return;
      }
      if (workflowId === 'albert_quick_capture') {
        const albertConnector = personalHub.getConnectorByType('albert_launcher');
        const endpoint = snapshot.webhookEndpoints.find(item => item.connectorId === albertConnector?.id);
        if (!endpoint) {
          res.status(400).json({ ok: false, error: 'Albert launcher endpoint is not configured.' });
          return;
        }
        const quickMessage = asString(req.body?.message) || 'Quick capture from launcher';
        taskManager.createTask(quickMessage, 3);
        res.json({
          ok: true,
          message: 'Launcher workflow ready.',
          command: `curl -X POST "${endpoint.url}" -H "content-type: application/json" -d '{"eventType":"user_message","data":{"message":"${quickMessage.replace(/"/g, '\\"')}"}}'`
        });
        return;
      }
      res.status(404).json({ ok: false, error: `Unknown workflow: ${workflowId}` });
    } catch (error) {
      res.status(500).json({ ok: false, error: (error as Error).message });
    }
  });
  app.post('/api/integrations/webhook/:connectorId/:token', async (req, res) => {
    if (!hasFeature('automations')) {
      res.status(403).json(featureErrorPayload('automations'));
      return;
    }

    const result = personalHub.ingestWebhook(req.params.connectorId, req.params.token, req.body);
    if (!result.ok) {
      res.status(401).json(result);
      return;
    }
    const snapshot = await syncPersonalHub(resolveBaseUrl(req));
    res.json({ ...result, snapshot });
  });

  app.post('/api/optimize', async (req, res) => {
    try {
      const summary = runFullOptimization();
      res.json({ ok: true, message: summary });
    } catch (error) {
      res.status(500).json({ ok: false, error: (error as Error).message });
    }
  });

  wss.on('connection', (ws: WebSocket) => {
    console.log('WebSocket client connected');
    hubChannel.registerSocket(ws);
    const send = (type: string, data: unknown) => ws.send(JSON.stringify({ type, data }));
    
    // Listen for Hermes notifications (streaming messages) and forward them
    hermesBridge.on('notification', (params) => {
      send('hermes_notification', params);
    });

    const sendPersonalSnapshot = async (type: string = 'personal_hub') => {
      const snapshot = await syncPersonalHub(DEFAULT_BASE_URL);
      send(type, snapshot);
    };
    const requireFeature = (feature: FeatureKey): boolean => {
      if (hasFeature(feature)) return true;
      send('error', featureErrorPayload(feature));
      return false;
    };
    
    ws.on('message', async (message: Buffer) => {
      try {
        const data = asRecord(JSON.parse(message.toString()));
        const messageType = asString(data.type);
        const payload = asRecord(data.data);
        switch (data.type) {
          case 'get_agents': send('agents', orchestrator.getAllAgents()); break;
          case 'get_tasks': send('tasks', taskManager.getAllTasks()); break;
          case 'get_automations': send('automations', automation.getAllAutomations()); break;
          case 'get_skills': send('skills', skills.getAllSkills()); break;
          case 'get_metrics': send('metrics', monitoring.getMetrics()); break;
          case 'get_money_stats': send('money_stats', moneyMaker.getStats()); break;
          case 'get_settings': send('settings', buildSettingsPayload()); break;
          case 'get_personal_hub':
          case 'sync_personal_hub':
            await sendPersonalSnapshot('personal_hub');
            break;
          case 'update_settings': {
            const patch = payload as any;
            if (typeof patch?.apiKeys?.licenseKey === 'string') {
              const normalizedKey = asString(patch.apiKeys.licenseKey).toUpperCase();
              if (normalizedKey && !validateGodModeKey(normalizedKey)) {
                send('error', 'Invalid license key format.');
                break;
              }
              patch.apiKeys.licenseKey = normalizedKey;
            }
            if (typeof patch?.subscription?.plan === 'string' && !['free', 'starter', 'pro', 'business', 'godmode'].includes(String(patch.subscription.plan).toLowerCase())) {
              send('error', 'Unsupported plan id.');
              break;
            }
            if (String(patch?.subscription?.plan || '').toLowerCase() === 'godmode') {
              const currentKey = asString((getSettings() as any)?.apiKeys?.licenseKey || '').toUpperCase();
              const incomingKey =
                typeof patch?.apiKeys?.licenseKey === 'string'
                  ? asString(patch.apiKeys.licenseKey).toUpperCase()
                  : '';
              const keyToValidate = incomingKey || currentKey;
              if (!validateGodModeKey(keyToValidate)) {
                send('error', 'Godmode requires a valid activation key.');
                break;
              }
              if (incomingKey) {
                patch.apiKeys = { ...(patch.apiKeys || {}), licenseKey: incomingKey };
              }
            }
            const newSettings = updateSettings(patch);
            send('settings_updated', { ...newSettings, entitlements: resolveEntitlements() });
            break;
          }
          case 'upsert_connector':
            try {
              const connector = personalHub.upsertConnector({
                id: asString(payload.id) || undefined,
                name: asString(payload.name),
                type: asString(payload.type) as any,
                enabled: typeof payload.enabled === 'boolean' ? payload.enabled : undefined,
                config: asRecord(payload.config) as Record<string, string>
              });
              send('connector_updated', connector);
              await sendPersonalSnapshot('personal_hub');
            } catch (error) {
              send('error', (error as Error).message);
            }
            break;
          case 'toggle_connector': {
            const connector = personalHub.toggleConnector(asString(payload.connector_id), asBoolean(payload.enabled));
            if (!connector) {
              send('error', 'Connector not found');
              break;
            }
            send('connector_toggled', connector);
            await sendPersonalSnapshot('personal_hub');
            break;
          }
          case 'delete_connector': {
            const deleted = personalHub.deleteConnector(asString(payload.connector_id));
            if (!deleted) {
              send('error', 'Connector not found');
              break;
            }
            send('connector_deleted', { id: asString(payload.connector_id) });
            await sendPersonalSnapshot('personal_hub');
            break;
          }
          case 'mood_checkin':
            personalHub.recordMoodCheckIn(Number(payload.score) || 50, asString(payload.note));
            await sendPersonalSnapshot('personal_hub');
            break;
          case 'run_personal_workflow': {
            if (!requireFeature('automations')) break;
            const workflowId = asString(payload.workflow_id);
            try {
              const snapshot = await syncPersonalHub(DEFAULT_BASE_URL);
              if (workflowId === 'notes_daily_digest') {
                await runAppleNotesDigest(snapshot);
                send('personal_workflow_result', { id: workflowId, ok: true, message: 'Apple Notes digest created.' });
                break;
              }
              if (workflowId === 'notion_daily_digest') {
                await runNotionDigest(snapshot);
                send('personal_workflow_result', { id: workflowId, ok: true, message: 'Notion digest created.' });
                break;
              }
              if (workflowId === 'albert_quick_capture') {
                const albertConnector = personalHub.getConnectorByType('albert_launcher');
                const endpoint = snapshot.webhookEndpoints.find(item => item.connectorId === albertConnector?.id);
                if (!endpoint) {
                  send('personal_workflow_result', { id: workflowId, ok: false, message: 'Albert connector is not configured.' });
                  break;
                }
                const quickMessage = asString(payload.message) || 'Quick capture from launcher';
                taskManager.createTask(quickMessage, 3);
                send('personal_workflow_result', {
                  id: workflowId,
                  ok: true,
                  message: 'Launcher workflow ready.',
                  command: `curl -X POST "${endpoint.url}" -H "content-type: application/json" -d '{"eventType":"user_message","data":{"message":"${quickMessage.replace(/"/g, '\\"')}"}}'`
                });
                break;
              }
              send('personal_workflow_result', { id: workflowId, ok: false, message: `Unknown workflow: ${workflowId}` });
            } catch (error) {
              send('personal_workflow_result', { id: workflowId, ok: false, message: (error as Error).message });
            }
            break;
          }
          case 'hermes_chat_send':
            try {
              const sessionId = asString(payload.session_id) || "default-zgc-session";
              const text = asString(payload.text);
              if (!text) break;
              
              const result = await hermesBridge.callTool('messages_send', {
                session_id: sessionId,
                text: text
              });
              send('hermes_chat_result', result);
            } catch (error) {
              send('error', (error as Error).message);
            }
            break;
          case 'set_mac_app_connected': {
            if (!requireFeature('personal_hub')) break;
            const app = personalHub.markAppConnected(asString(payload.app_id), asBoolean(payload.connected));
            if (!app) {
              send('error', 'App not found');
              break;
            }
            send('mac_app_updated', app);
            await sendPersonalSnapshot('personal_hub');
            break;
          }
          case 'refresh_mac_apps': {
            if (!requireFeature('desktop_automation')) break;
            const apps = await macIntegration.getInstalledApps();
            personalHub.updateInstalledApps(apps);
            send('mac_apps', personalHub.getMacApps());
            await sendPersonalSnapshot('personal_hub');
            break;
          }
          case 'create_agent':
            try {
              const agent = orchestrator.createAgent(asString(payload.name), asString(payload.agent_type), asString(payload.system_prompt));
              send('agent_created', agent);
            } catch (error) {
              send('error', (error as Error).message);
            }
            break;
          case 'delete_agent':
            orchestrator.deleteAgent(asString(payload.agent_id));
            send('agent_deleted', { id: asString(payload.agent_id) });
            break;
          case 'create_task':
            {
              const priority = Number(payload.priority);
              const task = taskManager.createTask(
                asString(payload.description),
                Number.isFinite(priority) ? priority : 3
              );
              personalHub.recordTaskCreated(task);
              personalHub.triggerOutboundWebhooks('task_created', { task });
              send('task_created', task);
            }
            break;
          case 'cancel_task': {
            const taskId = asString(payload.task_id);
            const cancelled = await taskManager.cancelTask(taskId);
            if (cancelled) {
              const task = taskManager.getTask(taskId);
              if (task) personalHub.recordTaskCancelled(task);
              personalHub.triggerOutboundWebhooks('task_cancelled', { taskId });
            }
            send('task_cancelled', { id: taskId });
            break;
          }
          case 'toggle_skill':
            {
              if (!requireFeature('skill_control')) break;
              const enabled = await skills.toggleSkill(asString(payload.skill_id));
              send('skill_toggled', { id: asString(payload.skill_id), enabled });
            }
            break;
          case 'create_automation':
            {
              if (!requireFeature('automations')) break;
              const auto = automation.createAutomation(asString(payload.name), asString(payload.trigger), asString(payload.action));
              send('automation_created', auto);
            }
            break;
          case 'delete_automation':
            if (!requireFeature('automations')) break;
            automation.deleteAutomation(asString(payload.automation_id));
            send('automation_deleted', { id: asString(payload.automation_id) });
            break;
          case 'optimize_mac':
            try {
              if (!requireFeature('command_execution')) break;
              const optResults = await macIntegration.optimizeSystem();
              send('mac_optimized', { results: optResults });
            } catch (error) {
              console.warn('⚠️ Kimi optimizer failed. Falling back to legacy mac optimizer...');
              const { generateAndRunMacro } = await import('../mac-optimizer.js');
              const { output } = await generateAndRunMacro('Optimize system performance by clearing caches and memory');
              send('mac_optimized', { results: output });
            }
            break;
          case 'clean_mac':
            try {
              if (!requireFeature('command_execution')) break;
              const cleanResults = await macIntegration.cleanSystem();
              send('mac_cleaned', { results: cleanResults });
            } catch (error) {
              console.warn('⚠️ Kimi cleaner failed. Falling back to legacy mac optimizer...');
              const { generateAndRunMacro } = await import('../mac-optimizer.js');
              const { output } = await generateAndRunMacro('Clean up system junk and caches');
              send('mac_cleaned', { results: output });
            }
            break;
          case 'find_money_opportunities':
            {
              const opps = await moneyMaker.findOpportunities();
              send('money_opportunities', opps);
            }
            break;
          case 'execute_money_workflow':
            {
              if (!requireFeature('automations')) break;
              const result = await moneyMaker.executeWorkflow(asString(payload.workflow_id));
              send('workflow_executed', { result });
            }
            break;
          case 'chat_message':
            try {
              personalHub.recordUserMessage(asString(payload.message));
              personalHub.triggerOutboundWebhooks('user_message', { message: asString(payload.message) });
              const response = await orchestrator.routeMessage(asString(payload.message), {
                persona: (data as any).persona,
                model: (data as any).model
              });
              personalHub.recordAgentMessage(response.response);
              personalHub.triggerOutboundWebhooks('agent_message', {
                agentId: response.agentId,
                agentName: orchestrator.getAgent(response.agentId)?.name,
                message: response.response
              });
              send('agent_message', {
                agent_id: response.agentId,
                agent_name: orchestrator.getAgent(response.agentId)?.name,
                message: response.response
              });
              
              // Also notify the unified Hub for multi-channel sync
              hubChannel.handleIncoming(ws, asString(payload.message)).catch((error) =>
                logWarning('dashboard-server', `Hub sync failed: ${errorMessage(error)}`),
              );
            } catch (error) {
              logWarning('dashboard-server', `Kimi chat router failed, falling back to legacy agent: ${errorMessage(error)}`);
              try {
                const { runAgent } = await import('../agent.js');
                const legacyFallback = await runAgent(asString(payload.message));
                personalHub.recordAgentMessage(legacyFallback);
                send('agent_message', {
                  agent_id: 'legacy-fallback',
                  agent_name: 'Tiffanie (Fallback)',
                  message: legacyFallback
                });
              } catch (fallbackError) {
                logError('dashboard-server', `Legacy agent fallback failed: ${errorMessage(fallbackError)}`);
                send('error', `Chat failed: ${errorMessage(fallbackError)}`);
              }
            }
            break;
          default:
            if (messageType) send('error', `Unsupported message type: ${messageType}`);
            break;
        }
      } catch (error) {
        logError('dashboard-server', `WebSocket message handling failed: ${errorMessage(error)}`);
        send('error', `Request failed: ${errorMessage(error)}`);
      }
    });
  
    ws.on('close', () => console.log('WebSocket client disconnected'));
  });

  console.log(`🔌 Kimi WebSocket mounted on /ws`);

  return {
    memory,
    modelRouter,
    taskManager,
    monitoring,
    voice,
    automation,
    macIntegration,
    moneyMaker,
    skills,
    personalHub,
    orchestrator
  };
}
