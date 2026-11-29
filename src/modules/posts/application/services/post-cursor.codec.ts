import { InvalidPostCursorError } from "../errors/post.errors.js";
import type { PostCursor } from "../../domain/repositories/post.repository.js";

interface CursorPayload {
  readonly id: string;
  readonly sortAt: string;
}

export function decodePostCursor(raw: string | undefined): PostCursor | undefined {
  if (raw === undefined) return undefined;
  try {
    if (raw.length > 512) throw new Error("Cursor is too long");
    const json = Buffer.from(raw, "base64url").toString("utf8");
    const payload = JSON.parse(json) as Partial<CursorPayload>;
    if (typeof payload.id !== "string" || typeof payload.sortAt !== "string") {
      throw new Error("Invalid cursor shape");
    }
    const date = new Date(payload.sortAt);
    if (!Number.isFinite(date.getTime()) || date.toISOString() !== payload.sortAt) {
      throw new Error("Invalid cursor date");
    }
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(payload.id)) {
      throw new Error("Invalid cursor id");
    }
    return { id: payload.id, sortAt: date };
  } catch {
    throw new InvalidPostCursorError();
  }
}

export function encodePostCursor(cursor: PostCursor): string {
  const payload: CursorPayload = {
    id: cursor.id,
    sortAt: cursor.sortAt.toISOString(),
  };
  return Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
}
