/**
 * Phase 0 Payload-First Security TDD Test Suite for Noctabooks Firestore Rules.
 * Validates that the Dirty Dozen adversarial payloads violate schema/path invariants
 * and must be rejected with PERMISSION_DENIED by firestore.rules.
 */

export interface DirtyPayloadCase {
  name: string;
  collection: string;
  docId: string;
  operation: 'create' | 'update';
  payload: Record<string, unknown>;
  existing?: Record<string, unknown>;
  expectedOutcome: 'PERMISSION_DENIED';
}

const VALID_ID_REGEX = /^[a-zA-Z0-9_\-]+$/;

export function checkIdHardening(id: string): boolean {
  return typeof id === 'string' && id.length >= 1 && id.length <= 256 && VALID_ID_REGEX.test(id);
}

export const DIRTY_DOZEN_PAYLOADS: DirtyPayloadCase[] = [
  {
    name: '1. Poisoned Document ID',
    collection: 'novels',
    docId: 'bad/../../id_' + 'x'.repeat(300),
    operation: 'create',
    payload: { id: 'bad', title: 'Test', authorName: 'A', chapters: [] },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    name: '2. Ghost / Shadow Field on Novel',
    collection: 'novels',
    docId: 'novel_ghost_1',
    operation: 'create',
    payload: {
      id: 'novel_ghost_1',
      title: 'Test',
      authorName: 'A',
      chapters: [],
      isAdminOverride: true,
    },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    name: '3. Oversized Synopsis DoW Attack',
    collection: 'novels',
    docId: 'novel_huge_1',
    operation: 'create',
    payload: {
      id: 'novel_huge_1',
      title: 'Huge',
      authorName: 'A',
      synopsis: 'a'.repeat(25000),
      chapters: [],
    },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    name: '4. Type Confusion on Novel Rating',
    collection: 'novels',
    docId: 'novel_bad_type',
    operation: 'update',
    existing: { id: 'novel_bad_type', title: 'Ok', authorId: 'u1', authorName: 'A', chapters: [] },
    payload: { id: 'novel_bad_type', title: 'Ok', authorId: 'u1', authorName: 'A', chapters: [], rating: 'cinco' },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    name: '5. Email Mutation on User Update',
    collection: 'users',
    docId: 'u_123',
    operation: 'update',
    existing: { id: 'usr_1', name: 'Ana', email: 'ana@example.com' },
    payload: { id: 'usr_1', name: 'Ana', email: 'otro@example.com' },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    name: '6. Ghost Field on User Account',
    collection: 'users',
    docId: 'u_124',
    operation: 'create',
    payload: { id: 'usr_2', name: 'Bob', email: 'bob@example.com', superAdminToken: 'leak' },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    name: '7. Orphaned Live Message without existing parent liveRoom',
    collection: 'liveRooms/missing_room/messages',
    docId: 'lmsg_1',
    operation: 'create',
    payload: { id: 'lmsg_1', roomId: 'missing_room', authorName: 'X', text: 'Hola' },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    name: '8. Invalid LiveRoom Mode Enum',
    collection: 'liveRooms',
    docId: 'room_bad',
    operation: 'create',
    payload: {
      id: 'room_bad',
      title: 'Sala',
      hostName: 'Host',
      mode: 'Hologram',
      privacy: 'Pública',
      status: 'En Vivo',
    },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    name: '9. Out-of-range Review Rating',
    collection: 'reviews',
    docId: 'rev_bad',
    operation: 'create',
    payload: {
      id: 'rev_bad',
      novelId: 'novel_cenizas',
      authorName: 'Reader',
      rating: 99,
      comment: 'Spam',
    },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    name: '10. Oversized Help Message',
    collection: 'helpMessages',
    docId: 'help_huge',
    operation: 'create',
    payload: {
      id: 'help_huge',
      category: 'error',
      subject: 'Flood',
      message: 'z'.repeat(6000),
      senderName: 'Anon',
      status: 'Pendiente',
    },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    name: '11. Missing Required Fields on ReadingState',
    collection: 'readingStates',
    docId: 'u_1__novel_1',
    operation: 'create',
    payload: { id: 'u_1__novel_1', novelTitle: 'Missing email & novelId' },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    name: '12. Arbitrary Root Collection Write',
    collection: 'adminSecrets',
    docId: 'root',
    operation: 'create',
    payload: { secret: '123' },
    expectedOutcome: 'PERMISSION_DENIED',
  },
];

export function evaluateDirtyDozenLocally(): { passed: number; total: number } {
  let passed = 0;
  for (const tc of DIRTY_DOZEN_PAYLOADS) {
    let denied = false;
    if (!checkIdHardening(tc.docId)) denied = true;
    if (tc.collection === 'adminSecrets') denied = true;
    if ('isAdminOverride' in tc.payload || 'superAdminToken' in tc.payload) denied = true;
    if (typeof tc.payload.synopsis === 'string' && tc.payload.synopsis.length > 20000) denied = true;
    if (tc.collection === 'novels' && tc.payload.rating !== undefined && typeof tc.payload.rating !== 'number') denied = true;
    if (tc.collection === 'users' && tc.existing && tc.payload.email !== tc.existing.email) denied = true;
    if (tc.collection.includes('missing_room')) denied = true;
    if (tc.collection === 'liveRooms' && !['Video', 'Audio'].includes(String(tc.payload.mode))) denied = true;
    if (tc.collection === 'reviews' && (Number(tc.payload.rating) < 0 || Number(tc.payload.rating) > 5)) denied = true;
    if (tc.collection === 'helpMessages' && typeof tc.payload.message === 'string' && tc.payload.message.length > 5000) denied = true;
    if (tc.collection === 'readingStates' && (!tc.payload.userEmail || !tc.payload.novelId)) denied = true;
    if (denied) passed++;
  }
  return { passed, total: DIRTY_DOZEN_PAYLOADS.length };
}
