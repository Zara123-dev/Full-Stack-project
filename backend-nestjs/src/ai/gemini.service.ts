import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { GoogleGenAI, Type, FunctionDeclaration } from '@google/genai';

export { Type };

export interface GeminiTurnResult {
  text: string;
  functionCalls: Array<{
    name: string;
    args: Record<string, any>;
  }>;
  modelContent?: any;
}

@Injectable()
export class GeminiService {
  private getApiKey(): string {
    return (process.env.GEMINI_API_KEY || '').trim();
  }

  getModel(): string {
    return (process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite').trim();
  }

  isConfigured(): boolean {
    return this.getApiKey().length > 0;
  }

  private getClient(): GoogleGenAI {
    const apiKey = this.getApiKey();
    if (!apiKey) {
      throw new ServiceUnavailableException(
        'Gemini AI is not configured yet. Please add GEMINI_API_KEY to backend-nestjs/.env and restart the server.',
      );
    }
    return new GoogleGenAI({ apiKey });
  }

  async generateWithTools({
    systemInstruction,
    contents,
    tools,
  }: {
    systemInstruction: string;
    contents: any[];
    tools: FunctionDeclaration[];
  }): Promise<GeminiTurnResult> {
    const ai = this.getClient();
    const model = this.getModel();

    try {
      const response = await ai.models.generateContent({
        model,
        contents,
        config: {
          systemInstruction,
          temperature: 0.2,
          tools: [{ functionDeclarations: tools }],
        },
      });

      const functionCalls = (response.functionCalls || []).map((fc) => ({
        name: fc.name || '',
        args: (fc.args as Record<string, any>) || {},
      }));

      const candidateContent = response.candidates?.[0]?.content;
      const text = response.text || '';

      return {
        text,
        functionCalls,
        modelContent: candidateContent,
      };
    } catch (err: any) {
      const msg = String(err?.message || err || '');
      const status = err?.status || err?.statusCode;

      if (
        status === 401 ||
        status === 403 ||
        msg.toLowerCase().includes('api key') ||
        msg.toLowerCase().includes('api_key_invalid')
      ) {
        throw new ServiceUnavailableException(
          'Invalid Gemini API key. Please check GEMINI_API_KEY in backend-nestjs/.env.',
        );
      }

      if (
        status === 429 ||
        msg.toLowerCase().includes('quota') ||
        msg.toLowerCase().includes('rate limit') ||
        msg.toLowerCase().includes('resource_exhausted')
      ) {
        throw new ServiceUnavailableException(
          'Gemini API rate limit or quota exceeded. Please wait a moment and try again.',
        );
      }

      if (
        status === 404 ||
        msg.toLowerCase().includes('model') && msg.toLowerCase().includes('not found')
      ) {
        throw new ServiceUnavailableException(
          `Configured Gemini model "${model}" is unavailable. Update GEMINI_MODEL in backend-nestjs/.env (e.g. gemini-2.5-flash).`,
        );
      }

      throw new ServiceUnavailableException(
        `Unable to reach Gemini AI service right now. Please try again later.`,
      );
    }
  }
}

