import {
  Injectable,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import * as crypto from 'crypto';
import { GeminiService } from './gemini.service';
import {
  AiToolsService,
  PendingActionDraft,
  StructuredBlock,
} from './ai-tools.service';
import { AuthUser } from './ai-permissions.service';
import { ChatRequestDto } from './dto/chat-request.dto';
import { ConfirmActionDto } from './dto/confirm-action.dto';

interface StoredConversation {
  contents: any[];
  updatedAt: number;
}

interface StoredPendingAction {
  id: string;
  userId: string;
  draft: PendingActionDraft;
  expiresAt: number;
}

@Injectable()
export class AiService {
  private conversations = new Map<string, StoredConversation>();
  private pendingActions = new Map<string, StoredPendingAction>();
  private readonly CONV_TTL_MS = 30 * 60 * 1000;
  private readonly ACTION_TTL_MS = 10 * 60 * 1000;
  private readonly MAX_HISTORY_ITEMS = 16;

  constructor(
    private readonly geminiService: GeminiService,
    private readonly aiToolsService: AiToolsService,
  ) {}

  getStatus() {
    return {
      success: true,
      configured: this.geminiService.isConfigured(),
      model: this.geminiService.getModel(),
    };
  }

  private pruneExpired() {
    const now = Date.now();
    for (const [k, v] of this.conversations.entries()) {
      if (now - v.updatedAt > this.CONV_TTL_MS) {
        this.conversations.delete(k);
      }
    }
    for (const [k, v] of this.pendingActions.entries()) {
      if (now > v.expiresAt) {
        this.pendingActions.delete(k);
      }
    }
  }

  private buildSystemInstruction(user: AuthUser): string {
    const today = new Date().toISOString().split('T')[0];
    return [
      `You are the EverNest Realty CRM AI Assistant.`,
      `Today's date is ${today}.`,
      `Authenticated user: ${user.name} (role: ${user.role}).`,
      `STRICT SCOPE RULE:`,
      `- You ONLY answer questions and perform actions related to EverNest Realty CRM (leads, customers, properties, follow-ups, site visits, tasks, team performance, and sales reports).`,
      `- If the user asks ANY off-topic or general-knowledge question (history, people not in CRM, politics, news, weather, coding, math, jokes, recipes, etc.), DO NOT answer it and DO NOT include any facts about the topic. Reply ONLY with: "I can only assist with EverNest Realty CRM topics such as leads, follow-ups, site visits, tasks, and sales reports."`,
      `- Simple greetings like "hi" or "hello" should get a brief 1-sentence welcome asking how you can help with the CRM.`,
      `FORMATTING & DATA RULES:`,
      `- Always use the provided CRM tools to retrieve real database information. Never fabricate leads, numbers, dates, or statistics.`,
      `- You do NOT have direct SQL or database access.`,
      `- When a tool returns records or report metrics, the UI automatically displays them in clean tables and cards right below your message.`,
      `- Therefore, keep your text reply to 1-2 short, friendly plain-text sentences summarizing the result. Do NOT repeat the list, table, or every metric in your text.`,
      `- Never use raw Markdown syntax such as **, ###, or * bullet lists in your response.`,
      `- For data-modifying requests (create_follow_up, create_task, update_lead), call the tool to prepare a confirmation card and ask the user to confirm in 1 short sentence. NEVER claim an action is already completed until the user confirms it.`,
      `- If a tool returns an error (missing info, ambiguous match, unauthorized, no records), explain it clearly in 1-2 simple sentences.`,
      `- Never request or reveal passwords, API keys, or JWT tokens.`,
    ].join('\n');
  }

  async chat(dto: ChatRequestDto, user: AuthUser) {
    this.pruneExpired();

    const conversationId = dto.conversationId || crypto.randomUUID();
    const convKey = `${user.id}:${conversationId}`;
    const existing = this.conversations.get(convKey);
    const contents: any[] = existing ? [...existing.contents] : [];

    contents.push({
      role: 'user',
      parts: [{ text: dto.message.trim() }],
    });

    const tools = this.aiToolsService.getToolDeclarations(user);
    const systemInstruction = this.buildSystemInstruction(user);

    const structuredBlocks: StructuredBlock[] = [];
    const toolsUsed: string[] = [];
    let pendingAction: Record<string, any> | null = null;
    let finalReply = '';

    // Allow up to 4 tool-calling rounds per user message
    const workingContents = [...contents];
    for (let step = 0; step < 4; step++) {
      const turn = await this.geminiService.generateWithTools({
        systemInstruction,
        contents: workingContents,
        tools,
      });

      if (!turn.functionCalls || turn.functionCalls.length === 0) {
        finalReply = turn.text || 'I processed your request.';
        if (turn.modelContent) {
          workingContents.push(turn.modelContent);
        } else {
          workingContents.push({
            role: 'model',
            parts: [{ text: finalReply }],
          });
        }
        break;
      }

      if (turn.modelContent) {
        workingContents.push(turn.modelContent);
      }

      const functionResponseParts: any[] = [];
      for (const call of turn.functionCalls) {
        toolsUsed.push(call.name);
        const result = await this.aiToolsService.executeTool(
          call.name,
          call.args,
          user,
        );

        if (result.structuredBlocks && result.structuredBlocks.length > 0) {
          structuredBlocks.push(...result.structuredBlocks);
        }

        if (result.pendingActionDraft) {
          const actionId = crypto.randomUUID();
          this.pendingActions.set(actionId, {
            id: actionId,
            userId: user.id,
            draft: result.pendingActionDraft,
            expiresAt: Date.now() + this.ACTION_TTL_MS,
          });
          pendingAction = {
            actionId,
            toolName: result.pendingActionDraft.toolName,
            title: result.pendingActionDraft.title,
            summary: result.pendingActionDraft.summary,
            details: result.pendingActionDraft.details,
          };
        }

        functionResponseParts.push({
          functionResponse: {
            name: call.name,
            response: result.toolResponse,
          },
        });
      }

      workingContents.push({
        role: 'user',
        parts: functionResponseParts,
      });
    }

    if (!finalReply) {
      finalReply = pendingAction
        ? pendingAction.summary
        : 'I have retrieved the requested information.';
    }

    // Store compact conversation history (bounded to MAX_HISTORY_ITEMS)
    const trimmed = workingContents.slice(-this.MAX_HISTORY_ITEMS);
    this.conversations.set(convKey, {
      contents: trimmed,
      updatedAt: Date.now(),
    });

    return {
      success: true,
      conversationId,
      reply: finalReply,
      structuredData: structuredBlocks,
      pendingAction,
      toolsUsed,
      configured: true,
    };
  }

  async confirmAction(dto: ConfirmActionDto, user: AuthUser) {
    this.pruneExpired();

    const stored = this.pendingActions.get(dto.actionId);
    if (!stored) {
      throw new NotFoundException(
        'This confirmation request has expired or was already processed.',
      );
    }

    if (stored.userId !== user.id) {
      throw new ForbiddenException(
        'You are not authorized to confirm this action.',
      );
    }

    // Always consume action once so it cannot be replayed
    this.pendingActions.delete(dto.actionId);

    if (!dto.confirmed) {
      return {
        success: true,
        executed: false,
        message: 'Action cancelled. No changes were made to the CRM.',
      };
    }

    const result = await this.aiToolsService.executeConfirmedAction(
      stored.draft,
      user,
    );

    return {
      success: true,
      executed: true,
      message: result.message,
      data: result.data,
    };
  }

  clearConversation(conversationId: string, user: AuthUser) {
    const convKey = `${user.id}:${conversationId}`;
    this.conversations.delete(convKey);
    return {
      success: true,
      message: 'Conversation cleared.',
    };
  }
}

