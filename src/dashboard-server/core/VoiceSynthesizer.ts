import axios from 'axios';
import { Voice } from '../types.js';

interface VoiceData { name: string; voiceId: string; description: string; category: string; provider: string; gender: string; isDefault: boolean; }

const defaultVoices: Record<string, VoiceData> = {
  zerogravityclaw_1: { name: 'ZGC - Soulful', voiceId: '6aDn1KB0hjpdcocrUkmq', description: 'Warm, soulful African American female voice', category: 'cloned', provider: 'elevenlabs', gender: 'female', isDefault: true },
  zerogravityclaw_2: { name: 'ZGC - Elegant', voiceId: 'DXX4Q5Bh1vqK8CciYVPf', description: 'Elegant, sophisticated African American female voice', category: 'cloned', provider: 'elevenlabs', gender: 'female', isDefault: false },
};

export class VoiceSynthesizer {
  private apiKey: string;
  private baseUrl = 'https://api.elevenlabs.io/v1';
  private voices: Map<string, VoiceData> = new Map(Object.entries(defaultVoices));

  constructor(apiKey?: string) { this.apiKey = apiKey || process.env.ELEVENLABS_API_KEY || ''; }

  async synthesize(text: string, voiceId: string = 'zerogravityclaw_1'): Promise<Buffer> {
    const voice = this.voices.get(voiceId);
    const actualVoiceId = voice?.voiceId || voiceId;
    if (!this.apiKey) throw new Error('ElevenLabs API key not configured');
    try {
      const response = await axios.post(`${this.baseUrl}/text-to-speech/${actualVoiceId}`,
        { text, model_id: 'eleven_monolingual_v1', voice_settings: { stability: 0.5, similarity_boost: 0.75 } },
        { headers: { 'xi-api-key': this.apiKey, 'Content-Type': 'application/json' }, responseType: 'arraybuffer' }
      );
      return Buffer.from(response.data);
    } catch (error) { throw new Error(`Voice synthesis failed: ${error}`); }
  }

  async synthesizeStream(text: string, voiceId: string = 'zerogravityclaw_1'): Promise<NodeJS.ReadableStream> {
    const voice = this.voices.get(voiceId);
    const actualVoiceId = voice?.voiceId || voiceId;
    if (!this.apiKey) throw new Error('ElevenLabs API key not configured');
    try {
      const response = await axios.post(`${this.baseUrl}/text-to-speech/${actualVoiceId}/stream`,
        { text, model_id: 'eleven_monolingual_v1', voice_settings: { stability: 0.5, similarity_boost: 0.75 } },
        { headers: { 'xi-api-key': this.apiKey, 'Content-Type': 'application/json' }, responseType: 'stream' }
      );
      return response.data;
    } catch (error) { throw new Error(`Voice stream failed: ${error}`); }
  }

  getVoices(): Voice[] {
    return Array.from(this.voices.entries()).map(([id, voice]) => ({ id, ...voice }));
  }

  getDefaultVoice(): Voice | undefined {
    const defaultEntry = Array.from(this.voices.entries()).find(([, v]) => v.isDefault);
    return defaultEntry ? { id: defaultEntry[0], ...defaultEntry[1] } : undefined;
  }

  async cloneVoice(name: string, description: string, audioFiles: Buffer[]): Promise<string> {
    if (!this.apiKey) throw new Error('ElevenLabs API key not configured');
    try {
      const FormData = (await import('form-data')).default;
      const formData = new FormData();
      formData.append('name', name);
      formData.append('description', description);
      audioFiles.forEach((file, index) => formData.append('files', file, `sample_${index}.mp3`));
      const response = await axios.post(`${this.baseUrl}/voices/add`, formData, { headers: { 'xi-api-key': this.apiKey, ...formData.getHeaders() } });
      const voiceId = response.data.voice_id;
      this.voices.set(voiceId, { name, voiceId, description, category: 'cloned', provider: 'elevenlabs', gender: 'unknown', isDefault: false });
      return voiceId;
    } catch (error) { throw new Error(`Voice cloning failed: ${error}`); }
  }

  async deleteVoice(voiceId: string): Promise<void> {
    if (!this.apiKey) throw new Error('ElevenLabs API key not configured');
    await axios.delete(`${this.baseUrl}/voices/${voiceId}`, { headers: { 'xi-api-key': this.apiKey } });
    this.voices.delete(voiceId);
  }

  async previewVoice(text: string, voiceId: string): Promise<string> {
    const audioBuffer = await this.synthesize(text, voiceId);
    return `data:audio/mp3;base64,${audioBuffer.toString('base64')}`;
  }
}
