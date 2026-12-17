import assert from 'node:assert/strict';
import test from 'node:test';
import { createInitialVaultState } from '../data/initialServices';
import {
  authenticateOperator,
  canDeleteOperator,
  canEditOperator,
  DEFAULT_ADMIN_DISPLAY_NAME,
  DEFAULT_ADMIN_USERNAME,
  ensureVaultOperators,
  getActivePersonalLoginOperator,
  hashOperatorPassword,
  isDefaultAdminSignedIn,
  isPasswordTakenByOtherOperator,
  isProtectedDefaultOperator,
  normalizeUsername,
  resolveActiveOperator,
  verifyOperatorPassword,
} from './operatorAuth';

test('hashes and verifies operator password with unique per-user salt', async () => {
  const cred = await hashOperatorPassword('Ruhies@2026');
  assert.ok(cred.hash.length > 20);
  assert.ok(cred.salt.length > 10);

  const valid = await verifyOperatorPassword('Ruhies@2026', {
    passwordHash: cred.hash,
    passwordSalt: cred.salt,
  });
  const invalid = await verifyOperatorPassword('WrongPass', {
    passwordHash: cred.hash,
    passwordSalt: cred.salt,
  });

  assert.equal(valid, true);
  assert.equal(invalid, false);
});

test('detects duplicate passwords across staff operators and authenticates by User ID', async () => {
  const cred1 = await hashOperatorPassword('PassAlpha1');
  const cred2 = await hashOperatorPassword('PassBeta2');

  const baseVault = ensureVaultOperators(createInitialVaultState());
  const op1 = {
    ...baseVault.operators![0],
    username: normalizeUsername('GM RUHIES'),
    displayName: DEFAULT_ADMIN_DISPLAY_NAME,
    passwordHash: cred1.hash,
    passwordSalt: cred1.salt,
  };
  const op2 = {
    id: 'op-counter-2',
    username: 'counter2',
    displayName: 'Counter Two',
    role: 'Reception',
    phone: '01700-111222',
    details: 'Evening Shift',
    passwordHash: cred2.hash,
    passwordSalt: cred2.salt,
    active: true,
    createdAt: '2026-12-16T00:00:00.000Z',
    updatedAt: '2026-12-16T00:00:00.000Z',
  };

  const list = [op1, op2];

  assert.equal(await isPasswordTakenByOtherOperator('PassAlpha1', list, op1.id), false);
  assert.equal(await isPasswordTakenByOtherOperator('PassBeta2', list, op1.id), true);

  const authed = await authenticateOperator(list, 'gmruhies', 'PassAlpha1');
  assert.equal(authed?.displayName, DEFAULT_ADMIN_DISPLAY_NAME);

  const denied = await authenticateOperator(list, 'gmruhies', 'PassBeta2');
  assert.equal(denied, null);
});

test('seeds protected GM RUHIES UDDIN (@gmruhies) and prefers personal login operator', async () => {
  const initial = ensureVaultOperators(createInitialVaultState());
  assert.equal(initial.operators![0].username, DEFAULT_ADMIN_USERNAME);
  assert.equal(initial.operators![0].displayName, DEFAULT_ADMIN_DISPLAY_NAME);
  assert.equal(initial.settings.defaultOperator, DEFAULT_ADMIN_DISPLAY_NAME);

  const cred = await hashOperatorPassword('RuhiesSecret1');
  const seedOp = initial.operators![0];
  const personalOp = {
    id: 'op-personal-2',
    username: 'counter2',
    displayName: 'Counter Two',
    role: 'Billing',
    phone: '',
    details: '',
    passwordHash: cred.hash,
    passwordSalt: cred.salt,
    active: true,
    createdAt: '2026-12-16T00:00:00.000Z',
    updatedAt: '2026-12-16T00:00:00.000Z',
  };

  const resolved = resolveActiveOperator({
    operators: [seedOp, personalOp],
    activeOperatorId: seedOp.id,
  });
  assert.equal(resolved?.id, personalOp.id);
  assert.equal(getActivePersonalLoginOperator([seedOp, personalOp], seedOp.id)?.displayName, 'Counter Two');

  const migrated = ensureVaultOperators({
    ...initial,
    operators: [seedOp, personalOp],
    activeOperatorId: seedOp.id,
    settings: { ...initial.settings, defaultOperator: 'Someone Else' },
  });
  assert.equal(migrated.activeOperatorId, personalOp.id);
  assert.equal(migrated.settings.defaultOperator, 'Counter Two');
});

test('never allows deleting GM RUHIES UDDIN (@gmruhies) and blocks edits/deletes for non-default IDs', () => {
  const baseVault = ensureVaultOperators(createInitialVaultState());
  const defaultAdmin = baseVault.operators![0];
  const staffTwo = {
    ...defaultAdmin,
    id: 'op-counter-2',
    username: 'counter2',
    displayName: 'Counter Two',
  };
  const staffThree = {
    ...defaultAdmin,
    id: 'op-counter-3',
    username: 'counter3',
    displayName: 'Counter Three',
  };

  assert.equal(isProtectedDefaultOperator(defaultAdmin), true);
  assert.equal(isProtectedDefaultOperator(staffTwo), false);
  assert.equal(isDefaultAdminSignedIn(defaultAdmin), true);
  assert.equal(isDefaultAdminSignedIn(staffTwo), false);

  // Default ID can NEVER be deleted even by itself
  assert.equal(canDeleteOperator(defaultAdmin, defaultAdmin), false);
  assert.equal(canDeleteOperator(staffTwo, defaultAdmin), false);

  // Default ID can edit/delete secondary IDs
  assert.equal(canEditOperator(defaultAdmin), true);
  assert.equal(canDeleteOperator(defaultAdmin, staffTwo), true);

  // Non-default IDs CANNOT edit or delete ANY ID
  assert.equal(canEditOperator(staffTwo), false);
  assert.equal(canDeleteOperator(staffTwo, staffTwo), false);
  assert.equal(canDeleteOperator(staffTwo, staffThree), false);
});
