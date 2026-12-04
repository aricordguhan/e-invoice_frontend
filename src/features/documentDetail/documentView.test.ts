// Run with: node --test (through tsx, which the backend already has). See the README note in the summary.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { DocumentDetail, HistoryEvent } from '../../api/types';
import {
  attachmentRows,
  formatAmount,
  groupIssues,
  moneyText,
  resultBox,
  ruleLabel,
  totalsRows,
} from './documentView';

const issue = (ruleId: string, message = 'm') => ({ ruleId, severity: 'error' as const, message });

describe('moneyText and formatAmount', () => {
  it('reads Decimal128 JSON, strings and numbers', () => {
    assert.equal(moneyText({ $numberDecimal: '105.00' }), '105.00');
    assert.equal(moneyText('7.5'), '7.5');
    assert.equal(moneyText(3), '3.00');
    assert.equal(moneyText(undefined), null);
    assert.equal(moneyText({ other: 1 }), null);
  });

  it('pads to two decimals and keeps longer values as stored', () => {
    assert.equal(formatAmount({ $numberDecimal: '105' }), '105.00');
    assert.equal(formatAmount('1.5'), '1.50');
    assert.equal(formatAmount('1.2345'), '1.2345');
    assert.equal(formatAmount(null), null);
  });
});

describe('resultBox', () => {
  const base: Pick<DocumentDetail, 'status' | 'ftaVerdict' | 'validation'> = {
    status: 'REJECTED',
    ftaVerdict: null,
    validation: [],
  };

  it('shows the FTA rejection as final and red', () => {
    assert.deepEqual(resultBox({ ...base, ftaVerdict: 'RE' }), {
      tone: 'bad',
      title: 'Rejected by the FTA (MLS RE)',
      final: true,
    });
  });

  it('shows the FTA acceptance as final and green, for AP and AB', () => {
    assert.deepEqual(resultBox({ ...base, status: 'ACCEPTED', ftaVerdict: 'AP' }), {
      tone: 'good',
      title: 'Accepted by the FTA (MLS AP)',
      final: true,
    });
    assert.equal(
      resultBox({ ...base, status: 'ACCEPTED', ftaVerdict: 'AB' })?.title,
      'Accepted by the FTA (MLS AB)',
    );
  });

  it('counts validation issues before the FTA has spoken', () => {
    const validation = [issue('AE-IBAN'), issue('AE-CURRENCY')];
    assert.deepEqual(resultBox({ status: 'VALIDATION_FAILED', ftaVerdict: null, validation }), {
      tone: 'bad',
      title: 'Validation failed with 2 issues',
      final: false,
    });
    assert.equal(
      resultBox({ status: 'VALIDATION_FAILED', ftaVerdict: null, validation: [issue('AE-IBAN')] })?.title,
      'Validation failed with 1 issue',
    );
  });

  it('has no box for a clean, unsent document', () => {
    assert.equal(resultBox({ status: 'READY', ftaVerdict: null, validation: [] }), null);
  });
});

describe('groupIssues and ruleLabel', () => {
  it('separates our checks, the FTA rules and SAP DRC errors', () => {
    const groups = groupIssues([
      issue('AE-IBAN'),
      issue('FTA-ibr-tdd-58'),
      issue('FTA-ibr-tdd-60'),
      issue('DRC-ibr-193-ae'),
    ]);
    assert.deepEqual(
      groups.checks.map((i) => i.ruleId),
      ['AE-IBAN'],
    );
    assert.deepEqual(
      groups.authority.map((i) => i.ruleId),
      ['FTA-ibr-tdd-58', 'FTA-ibr-tdd-60'],
    );
    assert.deepEqual(
      groups.drc.map((i) => i.ruleId),
      ['DRC-ibr-193-ae'],
    );
  });

  it('shows the rule without its source prefix', () => {
    assert.equal(ruleLabel('FTA-ibr-tdd-58'), 'ibr-tdd-58');
    assert.equal(ruleLabel('AE-IBAN'), 'AE-IBAN');
  });
});

describe('totalsRows', () => {
  it('maps the stored totals to net, tax, gross and payable', () => {
    const rows = totalsRows({
      taxExclusive: { $numberDecimal: '100.00' },
      vatTotal: { $numberDecimal: '5.00' },
      taxInclusive: { $numberDecimal: '105.00' },
      payable: { $numberDecimal: '105.00' },
    });
    assert.deepEqual(
      rows.map((r) => [r.key, r.value, r.bold]),
      [
        ['net', '100.00', false],
        ['tax', '5.00', false],
        ['gross', '105.00', true],
        ['payable', '105.00', false],
      ],
    );
  });

  it('leaves values empty when the totals are missing', () => {
    assert.deepEqual(
      totalsRows(null).map((r) => r.value),
      [null, null, null, null],
    );
  });
});

describe('attachmentRows', () => {
  it('lists only SAP DRC messages, with a label per kind', () => {
    const events: HistoryEvent[] = [
      {
        at: '2026-01-01T00:00:00Z',
        kind: 'audit',
        actor: 'user (admin)',
        action: 'document.submit',
        summary: 's',
        fromStatus: null,
        toStatus: null,
        reason: null,
      },
      {
        at: '2026-01-01T00:01:00Z',
        kind: 'drc',
        actor: 'SAP DRC',
        action: 'drc.push.delivery',
        summary: 'delivery push',
        fromStatus: null,
        toStatus: null,
        reason: null,
      },
      {
        at: '2026-01-01T00:02:00Z',
        kind: 'drc',
        actor: 'SAP DRC',
        action: 'drc.push.tdd',
        summary: 'tdd push',
        fromStatus: null,
        toStatus: null,
        reason: null,
      },
      {
        at: '2026-01-01T00:03:00Z',
        kind: 'drc',
        actor: 'SAP DRC',
        action: 'drc.push.mls',
        summary: 'mls push',
        fromStatus: null,
        toStatus: null,
        reason: null,
      },
      {
        at: '2026-01-01T00:04:00Z',
        kind: 'drc',
        actor: 'SAP DRC',
        action: 'drc.push.weird',
        summary: 'x',
        fromStatus: null,
        toStatus: null,
        reason: null,
      },
    ];
    assert.deepEqual(
      attachmentRows(events).map((row) => row.label),
      ['Delivery receipt', 'TDD receipt', 'FTA or buyer MLS', 'Other message'],
    );
  });
});
