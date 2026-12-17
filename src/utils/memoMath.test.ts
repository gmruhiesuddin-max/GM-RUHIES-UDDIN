import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyLineItemReturn,
  calculateMemoTotals,
  createCustomNoteLineItem,
  filterServices,
  formatDisplayDate,
  rankServiceMatches,
} from './memoMath';
import { buildInitialServices, SAMPLE_MEMO } from '../data/initialServices';

test('calculates Muntasir sample memo totals accurately', () => {
  const totals = calculateMemoTotals(SAMPLE_MEMO);
  assert.equal(totals.grossTotal, 19600);
  assert.equal(totals.returnedTotal, 0);
  assert.equal(totals.netTotal, 19600);
  assert.equal(totals.payableAmount, 13000);
  assert.equal(totals.dueAmount, 0);
  assert.equal(totals.refundDue, 0);
  assert.equal(totals.status, 'Paid');
});

test('handles partial item return and computes refund due accurately', () => {
  const { updatedItems, snapshot, totalReturnedNow } = applyLineItemReturn(
    SAMPLE_MEMO.items,
    { 'line-sample-2': 1 }, // return 1 cabin day (1800 Tk)
    'Patient discharged early'
  );
  assert.equal(snapshot.length, 1);
  assert.equal(totalReturnedNow, 1800);

  const totals = calculateMemoTotals({
    ...SAMPLE_MEMO,
    items: updatedItems,
    returns: [
      {
        id: 'ret-1',
        date: '2026-12-15',
        items: snapshot,
        totalReturned: totalReturnedNow,
        refundIssued: 0,
        reason: 'Patient discharged early',
        processedBy: 'Ruhies',
      },
    ],
  });

  assert.equal(totals.grossTotal, 19600);
  assert.equal(totals.returnedTotal, 1800);
  assert.equal(totals.netTotal, 17800);
  assert.equal(totals.payableAmount, 11200);
  assert.equal(totals.dueAmount, 0);
  assert.equal(totals.refundDue, 1800);
  assert.equal(totals.status, 'Refund Due');
});

test('seeded service catalog loads all categories and filters cleanly', () => {
  const services = buildInitialServices();
  assert.ok(services.length >= 250, `Expected 250+ services, got ${services.length}`);

  const cbcResults = filterServices(services, {
    query: 'CBC',
    category: 'All',
    status: 'All',
    room: 'All',
  });
  assert.ok(cbcResults.some((s) => s.servId === 5 && s.price === 400));

  const ctScanResults = filterServices(services, {
    query: 'Brain',
    category: 'CT Scan',
    status: 'Active',
    room: 'All',
  });
  assert.ok(ctScanResults.length >= 4);
});

test('ranks exact service name and Serv ID matches first for Enter-to-add', () => {
  const services = buildInitialServices();
  const t3Matches = rankServiceMatches(services, 'T3', 'All');
  assert.equal(t3Matches[0]?.name, 'T3');

  const idMatches = rankServiceMatches(services, '5', 'All');
  assert.equal(idMatches[0]?.servId, 5);
  assert.equal(idMatches[0]?.name, 'CBC');
});

test('creates custom note line item with quantity and Tk amount safely', () => {
  assert.equal(createCustomNoteLineItem('   ', '1', ''), null);

  const item = createCustomNoteLineItem('Cabin Ward Charge', '2', '1800');
  assert.ok(item);
  assert.equal(item.serviceName, 'Cabin Ward Charge');
  assert.equal(item.quantity, 2);
  assert.equal(item.unitPrice, 1800);

  const noteOnly = createCustomNoteLineItem('Special Dressing Note', '0', '-50');
  assert.ok(noteOnly);
  assert.equal(noteOnly.quantity, 1);
  assert.equal(noteOnly.unitPrice, 0);

  const services = buildInitialServices();
  const t3 = services.find((s) => s.name === 'T3');
  assert.ok(t3);

  const stagedWithoutNote = createCustomNoteLineItem('', '1', '700', t3);
  assert.ok(stagedWithoutNote);
  assert.equal(stagedWithoutNote.serviceName, 'T3');

  const stagedWithNote = createCustomNoteLineItem('Urgent', '2', '750', t3);
  assert.ok(stagedWithNote);
  assert.equal(stagedWithNote.serviceUid, t3.uid);
  assert.equal(stagedWithNote.servId, t3.servId);
  assert.equal(stagedWithNote.serviceName, 'T3 (Urgent)');
  assert.equal(stagedWithNote.quantity, 2);
  assert.equal(stagedWithNote.unitPrice, 750);

  const stagedAlreadyBracketed = createCustomNoteLineItem('(Fasting)', '1', '700', t3);
  assert.ok(stagedAlreadyBracketed);
  assert.equal(stagedAlreadyBracketed.serviceName, 'T3 (Fasting)');
});

test('formats ISO dates into clinical memo date format', () => {
  assert.equal(formatDisplayDate('2026-12-14'), '14/Dec/2026');
});
