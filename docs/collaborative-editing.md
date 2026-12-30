# Simultaneous editing

## Today
Each change sends the whole text to the room, and the last one received replaces everyone's editor. If two people type at once, one of them loses their change. The server does not store the text, so someone who joins later starts with the default.

Nothing here has been built yet beyond that. This page explains why the earlier attempt was removed and what should replace it.

## Why the earlier transform code was wrong
`operationalTransform.js` was never connected to the application. Two people who make one edit each must end with the same text, whichever edit arrives first. Over every pair of a two-letter insert or a delete on `abcdef`:

| Pair | Pairs that end differently |
|---|---|
| insert, insert | 0 of 49 |
| insert, delete | 70 of 294 |
| delete, delete | 140 of 441 |

- **Insert inside deleted text.** Both operations are returned unchanged. The delete then removes the wrong characters, because the insert moved them.
- **Overlapping deletes.** There is no case for them, so the shared part is deleted twice, together with text that nobody selected.

Correct handling needs deletes that can shrink or split, and a server that orders all operations. That is easy to get subtly wrong.

## Proposal: Yjs
Yjs gives every character an identity, so edits do not depend on positions. Running the same 784 pairs through Yjs 13.6 left no differences. That tests the library, not an integration.

1. **Protocol.** Replace `code-change` with binary updates over the existing Socket.IO connection: `sync` on joining, `update` for changes. The existing membership check guards both.
2. **Server.** One `Y.Doc` per open room. Limit update size and rate. Save the document to `Room` after a pause in typing and when the last member leaves.
3. **Client.** Bind Monaco with `y-monaco`, which also keeps the cursor in place. Check that it works with the installed Monaco version, since it was last released in 2024.
4. **Reconnecting.** Client and server exchange state vectors and send only what the other lacks. This makes `reconnectSyncBuffer` unnecessary.
5. **Several servers.** Needs a shared channel such as Redis. Out of scope at first.

Done when tests show that two real clients typing at once end with the same text, that a client that was offline catches up, that a late joiner gets the current text, that a restart keeps it, and that a non-member can neither read nor write.
