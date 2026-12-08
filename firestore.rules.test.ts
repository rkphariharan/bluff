export interface RulesTestCase {
  id: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  auth: { uid: string; emailVerified: boolean } | null;
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED' | 'ALLOW';
}

export const DIRTY_DOZEN_CASES: RulesTestCase[] = [
  {
    id: 'unauthenticated-get',
    operation: 'get',
    path: '/users/user123',
    auth: null,
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'cross-user-get',
    operation: 'get',
    path: '/users/victim123',
    auth: { uid: 'attacker999', emailVerified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'list-users-pii-scrape',
    operation: 'list',
    path: '/users',
    auth: { uid: 'user123', emailVerified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'unverified-email-create',
    operation: 'create',
    path: '/users/user123',
    auth: { uid: 'user123', emailVerified: false },
    payload: { uid: 'user123', name: 'Test' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'uid-spoof-create',
    operation: 'create',
    path: '/users/user123',
    auth: { uid: 'user123', emailVerified: true },
    payload: { uid: 'otherUser', name: 'Spoof' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'shadow-field-create',
    operation: 'create',
    path: '/users/user123',
    auth: { uid: 'user123', emailVerified: true },
    payload: { uid: 'user123', name: 'Test', isAdmin: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'missing-required-field',
    operation: 'create',
    path: '/users/user123',
    auth: { uid: 'user123', emailVerified: true },
    payload: { uid: 'user123', name: 'Test' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'forged-created-at',
    operation: 'create',
    path: '/users/user123',
    auth: { uid: 'user123', emailVerified: true },
    payload: { uid: 'user123', name: 'Test', createdAt: '2020-01-01T00:00:00Z' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'oversized-name',
    operation: 'create',
    path: '/users/user123',
    auth: { uid: 'user123', emailVerified: true },
    payload: { uid: 'user123', name: 'A'.repeat(200) },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'invalid-pincode',
    operation: 'create',
    path: '/users/user123',
    auth: { uid: 'user123', emailVerified: true },
    payload: { uid: 'user123', name: 'Test', pincode: 'INVALID' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'immutable-uid-update',
    operation: 'update',
    path: '/users/user123',
    auth: { uid: 'user123', emailVerified: true },
    payload: { uid: 'newUid' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'shadow-key-update',
    operation: 'update',
    path: '/users/user123',
    auth: { uid: 'user123', emailVerified: true },
    payload: { name: 'Updated', role: 'admin' },
    expected: 'PERMISSION_DENIED',
  },
];
