# Noctabooks Security & Validation Specification

## 1. Data Invariants
1. **Path Variable Hardening**: Every Firestore document ID (`novelId`, `userId`, `roomId`, `messageId`, `viewerId`, `sessionId`, `candidateId`, `reviewId`, `founderId`, `listId`, `reportId`, `codeId`, `postId`, `awardId`, `scheduleId`, `chapterId`, `notifId`, `stateId`, `msgId`) must satisfy `isValidId(id)`: non-empty, `<= 256` characters, matching `^[a-zA-Z0-9_\-]+$`.
2. **Master Gate on Subcollections**: Every `liveRooms/{roomId}` subcollection (`messages`, `viewers`, `signaling`, `hostCandidates`, `viewerCandidates`) requires the parent `/liveRooms/{roomId}` document to exist (`exists(...)`) before creating or updating child records.
3. **Strict Validation Blueprints**: Every `create` and `update` invokes its `isValid[Entity](incoming())` helper enforcing required fields (`hasAll`), allowlisted keys (`hasOnly`), runtime types (`is string`, `is bool`, `is number`, `is list`, `is map`), and explicit `.size()` bounds on every string and array.
4. **Immortal Identity & Key Fields**:
   - On `users/{userId}` update: `id` and `email` are immutable (`incoming().id == existing().id && incoming().email == existing().email`).
   - On `novels/{novelId}` update: `id` and `authorId` remain immutable.
   - On `reviews/{reviewId}` update: `id` and `novelId` remain immutable.
   - On `readingStates/{stateId}` update: `id`, `userEmail`, and `novelId` remain immutable.
5. **Bounded Arrays & Anti-Denial-of-Wallet**: Lists (`chapters`, `characters`, `relations`, `glossary`, `novelIds`, `library`, `highlights`, `items`, `nominees`, `replies`, `likedByNames`, `remindedByNames`) are explicitly `.size()` bounded; large string payloads (`coverUrl`, `synopsis`) have strict upper limits under Firestore's 1MB document cap.
6. **Client-Side Family Tree Read-Only & Secret Hiding**: Readers without strict novel authorship (`esAutorDeEstaObra === false`) cannot render or invoke edit controls, portrait uploads, node dragging, or secret toggles, and secret relationships/characters remain hidden.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Poisoned Document ID**: Path ID `../../../admin` or 1,500-char random string -> **Rejected** by `isValidId()`.
2. **Ghost / Shadow Field on Novel**: Creating a `Novel` with unexpected `isAdminOverride: true` -> **Rejected** by `keys().hasOnly(...)`.
3. **Oversized Synopsis / DoW Attack**: Writing a `Novel` with `synopsis` > 20,000 chars -> **Rejected** by `.size() <= 20000`.
4. **Type Confusion on Novel Rating**: Setting `rating: "cinco"` (string instead of number) -> **Rejected** by `data.rating is number`.
5. **Email Mutation on User Update**: Updating a `users/{userId}` doc to change `email` to another user's email -> **Rejected** by `incoming().email == existing().email`.
6. **Ghost Field on User Account**: Injecting `superAdminToken: "xyz"` into `users/{userId}` -> **Rejected** by `keys().hasOnly(...)`.
7. **Orphaned Live Message**: Writing to `liveRooms/nonexistent_room/messages/m1` -> **Rejected** by `exists(/databases/$(database)/documents/liveRooms/$(roomId))`.
8. **Invalid LiveRoom Mode/Status**: Creating a `LiveRoom` with `mode: "Hologram"` or `status: "Hackeada"` -> **Rejected** by enum check `data.mode in ['Video', 'Audio']`.
9. **Spoofed Review Rating**: Creating a `BookReview` with `rating: 99` or `rating: -5` -> **Rejected** by `data.rating >= 0 && data.rating <= 5`.
10. **Oversized Help Message**: Submitting `helpMessages/{msgId}` with `message` > 5,000 chars -> **Rejected** by `.size() <= 5000`.
11. **Missing Required Fields on ReadingState**: Writing `readingStates/{stateId}` without `userEmail` or `novelId` -> **Rejected** by `hasAll(...)`.
12. **Arbitrary Root Document Write**: Writing to `/adminSecrets/root` or `/arbitraryCollection/doc1` -> **Rejected** by global catch-all `match /{document=**} { allow read, write: if false; }`.
