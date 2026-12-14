import { ServerOptions, cli } from '@livekit/agents';
import { fileURLToPath } from 'node:url';
import { createVoiceAgentDefinition } from './agent.js';
import { loadConfig } from './config.js';

const config = loadConfig();
const agentDefinition = createVoiceAgentDefinition(config);

export default agentDefinition;

cli.runApp(
  new ServerOptions({
    agent: fileURLToPath(import.meta.url),
    agentName: config.LIVEKIT_AGENT_NAME,
    wsURL: config.LIVEKIT_URL,
    apiKey: config.LIVEKIT_API_KEY,
    apiSecret: config.LIVEKIT_API_SECRET,
    host: '0.0.0.0',
    port: config.VOICE_HEALTH_PORT,
    logLevel: config.VOICE_LOG_LEVEL,
    production: true,
    drainTimeout: 30_000,
    shutdownProcessTimeout: 10_000,
  }),
);
