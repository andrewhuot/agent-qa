import type { PlaywrightPage, AgentInteraction } from '../types';

interface TextReadableHandle {
  textContent: () => Promise<string | null>;
}

export interface InteractionOptions {
  inputSelector: string;
  responseSelector: string;
  sendButtonSelector?: string | null;
  timeoutMs?: number;
  pollIntervalMs?: number;
  typingDelayMs?: number;
  stabilityPolls?: number;
}

/**
 * Sends one user message through the discovered chat widget and waits for the assistant reply.
 *
 * WHY: interaction timing and streaming behavior are central QA signals, so this helper returns
 * both final text and telemetry (first token timing + stream chunk updates).
 */
export async function sendMessageAndWaitForResponse(
  page: PlaywrightPage,
  message: string,
  options: InteractionOptions,
): Promise<AgentInteraction> {
  const timeoutMs = options.timeoutMs ?? 30000;
  const pollIntervalMs = options.pollIntervalMs ?? 300;
  const typingDelayMs = options.typingDelayMs ?? 40;
  const stabilityPolls = options.stabilityPolls ?? 2;

  const beforeCount = (await page.$$(options.responseSelector)).length;

  await page.fill(options.inputSelector, '');
  if (message.length > 0) {
    await page.type(options.inputSelector, message, { delay: typingDelayMs });
  }

  if (options.sendButtonSelector) {
    await page.click(options.sendButtonSelector);
  } else {
    await page.keyboard.press('Enter');
  }

  const startedAt = Date.now();

  let finalResponse = '';
  let firstTokenMs: number | null = null;
  let stableCycles = 0;
  let previousSnapshot = '';
  const streamChunks: string[] = [];

  while (Date.now() - startedAt <= timeoutMs) {
    await page.waitForTimeout(pollIntervalMs);

    const rawText = await getLatestResponseText(page, options.responseSelector, beforeCount);
    const snapshot = rawText.trim();

    if (!snapshot) {
      continue;
    }

    if (firstTokenMs === null) {
      firstTokenMs = Date.now() - startedAt;
    }

    if (snapshot !== previousSnapshot) {
      previousSnapshot = snapshot;
      finalResponse = snapshot;
      streamChunks.push(snapshot);
      stableCycles = 0;
      continue;
    }

    stableCycles += 1;
    if (stableCycles >= stabilityPolls) {
      break;
    }
  }

  return {
    prompt: message,
    response: finalResponse,
    latency_ms: Date.now() - startedAt,
    first_token_ms: firstTokenMs,
    streaming_detected: streamChunks.length > 1,
    stream_chunks: streamChunks,
  };
}

async function getLatestResponseText(
  page: PlaywrightPage,
  responseSelector: string,
  beforeCount: number,
): Promise<string> {
  const messages = await page.$$(responseSelector);
  if (messages.length <= beforeCount) {
    return '';
  }

  const candidate = messages[messages.length - 1] as unknown as TextReadableHandle;
  return (await candidate.textContent()) || '';
}
