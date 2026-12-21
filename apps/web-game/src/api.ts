import type {
  CharacterSnapshot,
  CommandResult,
  Content,
  OriginId,
  Session,
} from "../../../packages/protocol";

// Plain HTTP on a private Wi-Fi address has getRandomValues but no randomUUID.
export function requestId() {
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 15) | 64;
  b[8] = (b[8] & 63) | 128;
  const hex = Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
  return [
    hex.slice(0, 8),
    hex.slice(8, 12),
    hex.slice(12, 16),
    hex.slice(16, 20),
    hex.slice(20),
  ].join("-");
}

export class ApiError extends Error {
  constructor(
    public code: string,
    message: string,
    public status = 0,
  ) {
    super(message);
  }
}
export class GameApi {
  account: string | null = null;
  session: Session | null = null;
  async request<T>(path: string, body?: unknown): Promise<T> {
    const abort = new AbortController();
    const timeout = window.setTimeout(() => abort.abort(), 8000);
    try {
      const response = await fetch(path, {
        method: body === undefined ? "GET" : "POST",
        signal: abort.signal,
        headers: {
          ...(this.account ? { "X-Account": this.account } : {}),
          "Content-Type": "application/json",
          ...(this.session
            ? {
                "X-Character-Id": this.session.characterId,
                Authorization: `Bearer ${this.session.token}`,
              }
            : {}),
        },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      });
      const result = await response.json();
      if (!response.ok)
        throw new ApiError(
          result.code ?? "SERVER_REJECTED",
          result.message ?? "Máy chủ chưa thể xử lý yêu cầu.",
          response.status,
        );
      return result as T;
    } catch (error) {
      if (error instanceof ApiError) throw error;
      throw new ApiError(
        "NETWORK",
        "Không kết nối được máy chủ. Hãy kiểm tra kết nối rồi thử lại.",
      );
    } finally {
      clearTimeout(timeout);
    }
  }
  bootstrap() {
    return this.request<Content>("/v1/bootstrap");
  }
  snapshot() {
    return this.request<CharacterSnapshot>("/v1/character");
  }
  create(requestId: string, name: string, originId: OriginId, body: string) {
    return this.request<Session & { snapshot: CharacterSnapshot }>(
      "/v1/characters",
      { requestId, name, originId, body },
    );
  }
  command(requestId: string, action: string, targetId?: string) {
    return this.request<CommandResult>("/v1/commands", {
      requestId,
      action,
      targetId,
    });
  }
  ticket() {
    return this.request<{ ticket: string }>("/v1/world/ticket", {});
  }
}
