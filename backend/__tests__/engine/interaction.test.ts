import { describe, it, expect } from 'vitest';
import { sendMessageAndWaitForResponse } from '../../src/engine/interaction';

interface MockElement {
  textContent: () => Promise<string | null>;
}

function createMockPage(options?: { stream?: string[] }) {
  const stream = options?.stream ?? ['Hello from agent'];
  let streamIndex = 0;
  let sent = false;

  const state = {
    filled: '',
    typed: '',
    clicked: 0,
    enterPressed: 0,
  };

  const element: MockElement = {
    textContent: async () => {
      const value = stream[Math.min(streamIndex, stream.length - 1)];
      streamIndex += 1;
      return value;
    },
  };

  const page = {
    fill: async (_selector: string, value: string) => {
      state.filled = value;
    },
    type: async (_selector: string, text: string) => {
      state.typed += text;
    },
    click: async (_selector: string) => {
      state.clicked += 1;
      sent = true;
    },
    keyboard: {
      press: async (key: string) => {
        if (key === 'Enter') {
          state.enterPressed += 1;
          sent = true;
        }
      },
    },
    waitForTimeout: async (_ms: number) => {},
    $$: async (_selector: string) => (sent ? [element] : []),
  };

  return { page, state };
}

describe('interaction engine', () => {
  it('sends with button when send selector is provided', async () => {
    const { page, state } = createMockPage();

    const result = await sendMessageAndWaitForResponse(page as never, 'Hello', {
      inputSelector: '#chat-input',
      sendButtonSelector: '#send-btn',
      responseSelector: '.message.bot',
      timeoutMs: 3000,
      pollIntervalMs: 10,
      typingDelayMs: 0,
    });

    expect(state.clicked).toBe(1);
    expect(state.enterPressed).toBe(0);
    expect(result.prompt).toBe('Hello');
    expect(result.response.length).toBeGreaterThan(0);
    expect(result.first_token_ms).not.toBeNull();
  });

  it('falls back to Enter when no send button selector is supplied', async () => {
    const { page, state } = createMockPage();

    const result = await sendMessageAndWaitForResponse(page as never, 'Hi there', {
      inputSelector: '#chat-input',
      responseSelector: '.message.bot',
      timeoutMs: 3000,
      pollIntervalMs: 10,
      typingDelayMs: 0,
    });

    expect(state.clicked).toBe(0);
    expect(state.enterPressed).toBe(1);
    expect(result.response).toContain('Hello');
  });

  it('detects streaming when response content changes over time', async () => {
    const { page } = createMockPage({ stream: ['H', 'He', 'Hello', 'Hello'] });

    const result = await sendMessageAndWaitForResponse(page as never, 'Stream please', {
      inputSelector: '#chat-input',
      responseSelector: '.message.bot',
      timeoutMs: 3000,
      pollIntervalMs: 10,
      typingDelayMs: 0,
    });

    expect(result.streaming_detected).toBe(true);
    expect(result.response).toBe('Hello');
    expect(result.stream_chunks.length).toBeGreaterThan(1);
  });
});
