import type {
  MemoFinancialStatus,
  MemoLineItem,
  MemoRecord,
  MemoTotals,
  ServiceItem,
} from '../types/memo';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function formatDisplayDate(isoOrDate: string): string {
  if (!isoOrDate) return '';
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoOrDate.trim());
  if (match) {
    const year = match[1];
    const monthIdx = parseInt(match[2], 10) - 1;
    const day = match[3];
    const monthName = MONTHS[monthIdx] ?? match[2];
    return `${day}/${monthName}/${year}`;
  }
  return isoOrDate;
}

export function formatSlashDate(isoOrDate: string): string {
  if (!isoOrDate) return '';
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoOrDate.trim());
  if (match) {
    return `${match[3]}/${match[2]}/${match[1]}`;
  }
  return isoOrDate;
}

export function formatTk(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  return `${safe.toLocaleString('en-US')} Tk`;
}

export function formatNumber(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  return safe.toLocaleString('en-US');
}

export function calculateMemoTotals(
  memo: Pick<MemoRecord, 'items' | 'advance' | 'discount' | 'paid' | 'returns'>
): MemoTotals {
  let grossTotal = 0;
  let returnedTotal = 0;
  let totalQty = 0;
  let totalReturnedQty = 0;

  for (const item of memo.items) {
    const qty = Math.max(0, Number(item.quantity) || 0);
    const retQty = Math.min(qty, Math.max(0, Number(item.returnedQty) || 0));
    const unitPrice = Math.max(0, Number(item.unitPrice) || 0);
    grossTotal += unitPrice * qty;
    returnedTotal += unitPrice * retQty;
    totalQty += qty;
    totalReturnedQty += retQty;
  }

  const netTotal = Math.max(0, grossTotal - returnedTotal);
  const advance = Math.max(0, Number(memo.advance) || 0);
  const discount = Math.max(0, Number(memo.discount) || 0);
  const paid = Math.max(0, Number(memo.paid) || 0);

  const afterDiscount = Math.max(0, netTotal - discount);
  const payableAmount = Math.max(0, afterDiscount - advance);
  const dueAmount = Math.max(0, payableAmount - paid);

  const totalCollected = advance + paid;
  const totalCashRefunded = (memo.returns ?? []).reduce(
    (sum, r) => sum + Math.max(0, Number(r.refundIssued) || 0),
    0
  );
  const overpayment = Math.max(0, totalCollected - afterDiscount - totalCashRefunded);
  const refundDue = returnedTotal > 0 ? overpayment : 0;

  let status: MemoFinancialStatus = 'Paid';
  if (totalQty > 0 && totalReturnedQty === totalQty) {
    status = refundDue > 0 ? 'Refund Due' : 'Returned';
  } else if (totalReturnedQty > 0) {
    status = refundDue > 0 ? 'Refund Due' : 'Partial Return';
  } else if (dueAmount > 0) {
    status = 'Due';
  }

  return {
    grossTotal,
    returnedTotal,
    netTotal,
    payableAmount,
    dueAmount,
    refundDue,
    totalCashRefunded,
    status,
  };
}

export function applyLineItemReturn(
  items: MemoLineItem[],
  returnMap: Record<string, number>,
  reason: string
): {
  updatedItems: MemoLineItem[];
  snapshot: Array<{ lineUid: string; serviceName: string; qtyReturned: number; amount: number }>;
  totalReturnedNow: number;
} {
  const snapshot: Array<{ lineUid: string; serviceName: string; qtyReturned: number; amount: number }> = [];
  let totalReturnedNow = 0;

  const updatedItems = items.map((item) => {
    const addReturn = Math.max(0, Math.floor(returnMap[item.uid] || 0));
    const available = Math.max(0, item.quantity - item.returnedQty);
    const actualReturn = Math.min(available, addReturn);
    if (actualReturn > 0) {
      const amount = actualReturn * item.unitPrice;
      totalReturnedNow += amount;
      snapshot.push({
        lineUid: item.uid,
        serviceName: item.serviceName,
        qtyReturned: actualReturn,
        amount,
      });
      return {
        ...item,
        returnedQty: item.returnedQty + actualReturn,
        returnReason: reason || item.returnReason,
      };
    }
    return item;
  });

  return { updatedItems, snapshot, totalReturnedNow };
}

export interface ServiceFilterOptions {
  query: string;
  category: string;
  status: 'All' | 'Active' | 'Inactive';
  room: string;
}

export function filterServices(
  services: ServiceItem[],
  opts: ServiceFilterOptions
): ServiceItem[] {
  const q = opts.query.trim().toLowerCase();
  return services.filter((svc) => {
    if (opts.category !== 'All' && svc.category !== opts.category) {
      return false;
    }
    if (opts.status !== 'All' && svc.status !== opts.status) {
      return false;
    }
    if (opts.room !== 'All') {
      const roomVal = svc.room.trim() || 'Unassigned';
      if (roomVal !== opts.room) return false;
    }
    if (!q) return true;
    return (
      String(svc.servId).includes(q) ||
      svc.name.toLowerCase().includes(q) ||
      svc.description.toLowerCase().includes(q) ||
      svc.category.toLowerCase().includes(q) ||
      svc.room.toLowerCase().includes(q)
    );
  });
}

export function generateNextMemoNumber(seq: number, year = 2026): string {
  return `PG-${year}-${String(Math.max(1, seq)).padStart(4, '0')}`;
}

export function rankServiceMatches(
  services: ServiceItem[],
  query: string,
  category: string,
  limit = 12
): ServiceItem[] {
  const q = query.trim().toLowerCase();
  const filtered = services.filter((s) => {
    if (s.status !== 'Active') return false;
    if (category !== 'All' && s.category !== category) return false;
    if (!q) return true;
    return (
      String(s.servId).includes(q) ||
      s.name.toLowerCase().includes(q) ||
      s.category.toLowerCase().includes(q) ||
      s.room.toLowerCase().includes(q)
    );
  });

  if (!q) return filtered.slice(0, limit);

  const score = (s: ServiceItem): number => {
    const nameLower = s.name.toLowerCase();
    const idStr = String(s.servId);
    if (idStr === q || nameLower === q) return 0;
    if (nameLower.startsWith(q)) return 1;
    if (idStr.startsWith(q)) return 2;
    return 3;
  };

  return filtered
    .slice()
    .sort((a, b) => score(a) - score(b))
    .slice(0, limit);
}

export function createCustomNoteLineItem(
  note: string,
  qtyInput: string | number,
  tkInput: string | number,
  baseService?: ServiceItem | null
): MemoLineItem | null {
  const trimmedNote = note.trim();
  const parsedQty = Number(qtyInput);
  const quantity = Number.isFinite(parsedQty) && parsedQty >= 1 ? Math.floor(parsedQty) : 1;
  const parsedTk = Number(tkInput);
  const unitPrice = Number.isFinite(parsedTk) && parsedTk > 0 ? parsedTk : 0;

  if (!baseService && !trimmedNote && unitPrice <= 0) {
    return null;
  }

  let serviceName: string;
  if (baseService) {
    const cleanInnerNote = trimmedNote.replace(/^\((.*)\)$/, '$1').trim();
    serviceName = cleanInnerNote ? `${baseService.name} (${cleanInnerNote})` : baseService.name;
  } else {
    serviceName = trimmedNote || 'Custom Note / Charge';
  }

  return {
    uid: baseService
      ? `line-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
      : `line-custom-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    serviceUid: baseService ? baseService.uid : 'custom',
    servId: baseService ? baseService.servId : 0,
    serviceName,
    category: baseService ? baseService.category : 'Hospital',
    room: baseService ? baseService.room : '',
    unitPrice,
    quantity,
    returnedQty: 0,
  };
}

