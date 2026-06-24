import { ActionType, AutomationTrigger } from '@prisma/client';
import { describe, expect, it, vi } from 'vitest';
import { AutomationEngineService } from './automation-engine.service';

/**
 * The condition gate is the heart of the engine: an automation with a
 * responseField/responseValue must fire ONLY when the submission carries that
 * answer. We exercise it through the public handleEvent path.
 */
function buildEngine(automation: unknown) {
  const sms = { send: vi.fn().mockResolvedValue({}) };
  const email = { send: vi.fn().mockResolvedValue({}) };
  const prisma = {
    automation: { findMany: vi.fn().mockResolvedValue([automation]) },
    communication: { create: vi.fn().mockResolvedValue({}) }
  };
  const engine = new AutomationEngineService(prisma as never, sms as never, email as never);
  return { engine, sms };
}

const conditionalSmsAutomation = {
  id: 'auto-1',
  responseField: 'interest',
  responseValue: 'Prayer',
  actions: [{ type: ActionType.SEND_SMS, order: 0, config: { body: 'Praying for you, {{firstName}}' } }]
};

const member = { id: 'm-1', fullName: 'Grace Wanjiku', email: null, phone: '+254700111222' };

describe('AutomationEngineService condition gate', () => {
  it('fires the action when the response matches the condition', async () => {
    const { engine, sms } = buildEngine(conditionalSmsAutomation);

    await engine.handleEvent('tenant-1', AutomationTrigger.FORM_SUBMITTED, {
      formId: 'form-1',
      member,
      answers: { interest: 'Prayer' }
    });

    expect(sms.send).toHaveBeenCalledTimes(1);
    // Template token resolved against the member's first name.
    expect(sms.send.mock.calls[0][0].message).toBe('Praying for you, Grace');
  });

  it('does not fire when the response does not match', async () => {
    const { engine, sms } = buildEngine(conditionalSmsAutomation);

    await engine.handleEvent('tenant-1', AutomationTrigger.FORM_SUBMITTED, {
      formId: 'form-1',
      member,
      answers: { interest: 'Baptism' }
    });

    expect(sms.send).not.toHaveBeenCalled();
  });

  it('fires unconditionally when no responseField is set', async () => {
    const { engine, sms } = buildEngine({ ...conditionalSmsAutomation, responseField: null, responseValue: null });

    await engine.handleEvent('tenant-1', AutomationTrigger.FORM_SUBMITTED, {
      formId: 'form-1',
      member,
      answers: {}
    });

    expect(sms.send).toHaveBeenCalledTimes(1);
  });
});
