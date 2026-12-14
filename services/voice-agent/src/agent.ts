import {
  AutoSubscribe,
  StopResponse,
  type ChatChunk,
  type ChatContext,
  type JobContext,
  type JobProcess,
  type ModelSettings,
  type ToolContext,
  type VAD,
  defineAgent,
  llm,
  voice,
} from '@livekit/agents';
import * as cartesia from '@livekit/agents-plugin-cartesia';
import * as deepgram from '@livekit/agents-plugin-deepgram';
import * as inworld from '@livekit/agents-plugin-inworld';
import * as openai from '@livekit/agents-plugin-openai';
import * as silero from '@livekit/agents-plugin-silero';
import { ReadableStream } from 'node:stream/web';
import { z } from 'zod';
import type { VoiceConfig } from './config.js';
import { ABSTENTION_MESSAGE, SESSION_END_MESSAGE, evaluateGuardrails } from './guardrails.js';
import { parseJobMetadata } from './job-metadata.js';
import { formatHours, identityFromConfig, type BusinessIdentity } from './business-info.js';
import { buildAgentInstructions, buildGreeting } from './persona.js';
import { RagClient, formatSourcesForModel } from './rag-client.js';
import { enforceResponsePolicy } from './response-policy.js';
import { simulateAppointment } from './scheduling.js';
import {
  addTurn,
  clearSessionState,
  createSessionState,
  replaceSources,
  type KnowledgeSource,
  type VoiceSessionState,
} from './session-store.js';
import { classifyTurn } from './turn-router.js';

type ProcessData = {
  vad?: VAD;
};

const createStt = (config: VoiceConfig): deepgram.STT =>
  new deepgram.STT({
    apiKey: config.DEEPGRAM_API_KEY,
    model: config.VOICE_STT_MODEL,
    language: config.VOICE_STT_LANGUAGE,
    smartFormat: true,
    punctuate: true,
    ...(config.DEEPGRAM_BASE_URL ? { baseUrl: config.DEEPGRAM_BASE_URL } : {}),
  });

const createLlm = (config: VoiceConfig): openai.LLM =>
  new openai.LLM({
    apiKey: config.OPENAI_API_KEY,
    model: config.VOICE_LLM_MODEL,
    temperature: 0.1,
    parallelToolCalls: false,
    ...(config.VOICE_LLM_BASE_URL ? { baseURL: config.VOICE_LLM_BASE_URL } : {}),
  });

const createTts = (config: VoiceConfig): cartesia.TTS | inworld.TTS => {
  if (config.VOICE_TTS_PROVIDER === 'inworld') {
    return new inworld.TTS({
      ...(config.INWORLD_API_KEY ? { apiKey: config.INWORLD_API_KEY } : {}),
      ...(config.INWORLD_VOICE_ID ? { voice: config.INWORLD_VOICE_ID } : {}),
      // No Cartesia-style default here: an unset VOICE_TTS_MODEL falls through
      // to the Inworld plugin's own default model instead of inheriting
      // Cartesia's 'sonic-3'.
      ...(config.VOICE_TTS_MODEL ? { model: config.VOICE_TTS_MODEL } : {}),
      language: config.VOICE_TTS_LANGUAGE,
      ...(config.INWORLD_BASE_URL ? { baseURL: config.INWORLD_BASE_URL } : {}),
      ...(config.INWORLD_WS_URL ? { wsURL: config.INWORLD_WS_URL } : {}),
    });
  }

  return new cartesia.TTS({
    ...(config.CARTESIA_API_KEY ? { apiKey: config.CARTESIA_API_KEY } : {}),
    // The Cartesia-specific model default lives here (not in the zod schema)
    // so that it never leaks into the Inworld branch above.
    model: config.VOICE_TTS_MODEL ?? 'sonic-3',
    language: config.VOICE_TTS_LANGUAGE,
    ...(config.VOICE_TTS_VOICE ? { voice: config.VOICE_TTS_VOICE } : {}),
    ...(config.CARTESIA_BASE_URL ? { baseUrl: config.CARTESIA_BASE_URL } : {}),
  });
};

type PublishSources = (sources: KnowledgeSource[]) => Promise<void>;

const createSchedulingTool = (state: VoiceSessionState) => ({
  agendarCita: llm.tool({
    description:
      'Agenda una cita para una mascota del tutor. Úsala sólo cuando ya sepas la mascota, el motivo y el día que prefiere. NO sirve para cancelar ni reprogramar.',
    parameters: z.object({
      petName: z.string().min(1).max(40).describe('Nombre de la mascota, tal como consta en la sesión.'),
      reason: z.string().min(2).max(80).describe('Motivo de la cita.'),
      preferredDay: z.string().min(2).max(40).describe('Día pedido, en las palabras del tutor.'),
      preferredTime: z.string().max(40).optional().describe('Hora o franja preferida, si la dijo.'),
      modality: z.string().max(20).optional().describe('presencial o videollamada.'),
    }),
    execute: async ({ petName, reason, preferredDay, preferredTime, modality }) => {
      const result = simulateAppointment(
        {
          petName,
          reason,
          preferredDay,
          ...(preferredTime ? { preferredTime } : {}),
          ...(modality ? { modality } : {}),
        },
        state.pets,
      );

      if (!result.ok) {
        if (result.reason === 'unknown_pet') {
          return {
            ok: false,
            problem: 'Esa mascota no consta en la ficha del tutor.',
            knownPets: result.knownPets,
          };
        }
        return {
          ok: false,
          problem:
            result.reason === 'closed_day'
              ? 'Ese día la clínica no agenda citas.'
              : 'No queda ninguna franja libre a esa hora dentro del horario de ese día.',
          openingHours: formatHours(),
        };
      }

      state.appointments.push(result.appointment);
      return { ok: true, appointment: result.appointment };
    },
  }),
});

const createTools = (
  state: VoiceSessionState,
  ragClient: RagClient,
  publishSources: PublishSources,
  schedulingMode: VoiceConfig['VOICE_SCHEDULING_MODE'],
) => ({
  searchKnowledge: llm.tool({
    description:
      'Busca evidencia veterinaria. Úsala para refinar una consulta antes de responder; nunca inventes fuentes.',
    parameters: z.object({
      query: z.string().min(2).max(2_000),
    }),
    execute: async ({ query }) => {
      const result = await ragClient.search(query, state.sessionId);

      if (!result.ok) {
        replaceSources(state, []);
        return { ok: false, abstain: true };
      }

      replaceSources(state, result.sources);
      await publishSources(result.sources);
      return {
        ok: true,
        sources: result.sources,
        citationFormat: '[S<number>]',
      };
    },
  }),
  ...(schedulingMode === 'simulated' ? createSchedulingTool(state) : {}),
  endSession: llm.tool({
    description: 'Finaliza la sesión únicamente cuando el usuario lo solicita de forma explícita.',
    parameters: z.object({
      confirmed: z.literal(true),
    }),
    execute: async () => {
      state.ended = true;
      return { ended: true };
    },
  }),
});

class PetfhansVoiceAgent extends voice.Agent<VoiceSessionState> {
  readonly #ragClient: RagClient;
  readonly #state: VoiceSessionState;
  readonly #publishSources: PublishSources;

  constructor(
    state: VoiceSessionState,
    ragClient: RagClient,
    publishSources: PublishSources,
    identity: BusinessIdentity,
    schedulingMode: VoiceConfig['VOICE_SCHEDULING_MODE'],
  ) {
    super({
      instructions: buildAgentInstructions({
        identity,
        ...(state.ownerFirstName ? { ownerFirstName: state.ownerFirstName } : {}),
        pets: state.pets,
        schedulingEnabled: schedulingMode === 'simulated',
      }),
      tools: createTools(state, ragClient, publishSources, schedulingMode),
    });
    this.#ragClient = ragClient;
    this.#state = state;
    this.#publishSources = publishSources;
  }

  override async onUserTurnCompleted(
    chatContext: ChatContext,
    newMessage: Parameters<voice.Agent<VoiceSessionState>['onUserTurnCompleted']>[1],
  ): Promise<void> {
    const userInput = newMessage.textContent?.trim() ?? '';
    const decision = evaluateGuardrails(userInput);

    addTurn(this.#state, { role: 'user', category: decision.category });

    if (decision.action === 'block') {
      this.#state.currentTurnMode = 'factual';
      this.session.say(decision.response, {
        allowInterruptions: false,
        addToChatCtx: true,
      });
      addTurn(this.#state, { role: 'assistant', category: decision.category });
      throw new StopResponse();
    }

    // Los guardrails ya dieron paso: ahora se decide QUÉ política de salida
    // aplicará este turno. Recepción (saludo, horarios, agenda) no necesita
    // evidencia citada; cualquier otra cosa sí, y por tanto pasa por el RAG.
    const mode = classifyTurn(userInput);
    this.#state.currentTurnMode = mode;

    if (mode === 'conversational') {
      // Sin búsqueda RAG y sin fuentes: este turno no puede hacer
      // afirmaciones veterinarias, y la política de salida lo verifica.
      replaceSources(this.#state, []);
      await this.#publishSources([]);
      return;
    }

    const result = await this.#ragClient.search(userInput, this.#state.sessionId);
    if (!result.ok) {
      replaceSources(this.#state, []);
      this.session.say(ABSTENTION_MESSAGE, {
        allowInterruptions: false,
        addToChatCtx: true,
      });
      addTurn(this.#state, { role: 'assistant', category: 'abstention' });
      throw new StopResponse();
    }

    replaceSources(this.#state, result.sources);
    await this.#publishSources(result.sources);
    chatContext.addMessage({
      role: 'developer',
      content: formatSourcesForModel(result.sources),
    });
  }

  override async llmNode(
    chatContext: ChatContext,
    toolContext: ToolContext,
    modelSettings: ModelSettings,
  ): Promise<ReadableStream<ChatChunk | string> | null> {
    const rawStream = await super.llmNode(chatContext, toolContext, modelSettings);
    if (!rawStream) return null;

    const chunks: ChatChunk[] = [];
    const metadataChunks: ChatChunk[] = [];
    let text = '';
    let hasToolCalls = false;

    for await (const chunk of rawStream) {
      if (typeof chunk === 'string') {
        text += chunk;
        continue;
      }

      if (typeof chunk === 'symbol') {
        continue;
      }

      if (chunk.delta?.toolCalls?.length) {
        hasToolCalls = true;
      }

      if (chunk.delta?.content) {
        text += chunk.delta.content;
      }

      if (chunk.delta?.toolCalls?.length || chunk.usage) {
        chunks.push(chunk);
      } else if (chunk.delta && !chunk.delta.content) {
        metadataChunks.push(chunk);
      }
    }

    if (hasToolCalls) {
      return ReadableStream.from([...metadataChunks, ...chunks]);
    }

    const safeOutput = this.#state.ended
      ? SESSION_END_MESSAGE
      : enforceResponsePolicy(text, this.#state, this.#state.currentTurnMode);
    addTurn(this.#state, {
      role: 'assistant',
      category: safeOutput === ABSTENTION_MESSAGE ? 'abstention' : 'normal',
    });

    if (this.#state.ended) {
      setTimeout(() => this.session.shutdown({ drain: true }), 3_000);
    }

    return ReadableStream.from([safeOutput, ...chunks.filter((chunk) => chunk.usage)]);
  }
}

export const createVoiceAgentDefinition = (config: VoiceConfig) =>
  defineAgent({
    prewarm: async (process: JobProcess<ProcessData>) => {
      process.userData.vad = await silero.VAD.load();
    },
    entry: async (context: JobContext<ProcessData>) => {
      await context.connect(undefined, AutoSubscribe.AUDIO_ONLY);
      const localParticipant = context.room.localParticipant;
      if (!localParticipant) {
        throw new Error('Participante local de LiveKit no disponible');
      }

      const vad = context.proc.userData.vad;
      if (!vad) {
        throw new Error('VAD no inicializado');
      }

      // El backend adjunta el contexto del tutor al despacho del agente
      // (RoomAgentDispatch.metadata, firmado dentro del JWT). Si falta o viene
      // corrupto, `parseJobMetadata` degrada a contexto vacío y la asistente
      // sigue atendiendo, sólo que sin personalizar.
      const metadata = parseJobMetadata(context.job.metadata);
      const identity = identityFromConfig(config);

      const state = createSessionState(
        metadata.sessionId ?? context.room.name ?? context.job.id,
        {
          ...(metadata.ownerFirstName ? { ownerFirstName: metadata.ownerFirstName } : {}),
          pets: metadata.pets,
        },
      );
      const ragClient = new RagClient(config);
      const publishSources: PublishSources = async (sources) => {
        try {
          const payload = JSON.stringify({
            sources: sources.map(({ id, title, url }) => ({
              id,
              title,
              url,
            })),
          });
          await localParticipant.sendText(payload, { topic: 'sources' });
        } catch {
          // Las fuentes visuales son auxiliares; la respuesta de voz continúa.
        }
      };
      const session = new voice.AgentSession<VoiceSessionState>({
        stt: createStt(config),
        llm: createLlm(config),
        tts: createTts(config),
        vad,
        userData: state,
        maxToolSteps: 2,
        turnHandling: {
          turnDetection: 'vad',
          preemptiveGeneration: { enabled: false },
        },
      });
      context.room.registerTextStreamHandler('voice-control', async (reader) => {
        try {
          const text = await reader.readAll();
          const message = JSON.parse(text) as { type?: string };
          if (message.type === 'interrupt') {
            session.interrupt({ force: true });
          }
        } catch {
          // Ignora mensajes de control malformados.
        }
      });
      const sessionTimeout = setTimeout(() => {
        void context.room.disconnect();
      }, config.VOICE_SESSION_MAX_SECONDS * 1_000);

      context.addShutdownCallback(async () => {
        clearTimeout(sessionTimeout);
        context.room.unregisterTextStreamHandler('voice-control');
        await session.close();
        clearSessionState(state);
      });

      await session.start({
        agent: new PetfhansVoiceAgent(
          state,
          ragClient,
          publishSources,
          identity,
          config.VOICE_SCHEDULING_MODE,
        ),
        room: context.room,
        record: false,
      });

      // Saludo de apertura. Va por `say` y no por el LLM a propósito: es texto
      // fijo nuestro, así que no pasa por la política de citas ni gasta un
      // turno de modelo.
      session.say(buildGreeting(identity, state.ownerFirstName), {
        allowInterruptions: true,
        addToChatCtx: true,
      });
    },
  });
