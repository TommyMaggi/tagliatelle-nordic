/** An error the API routes can return as is: `status` is the HTTP status, `code` is stable. */
export class AgentError extends Error {
  status: number;
  code: string;
  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = "AgentError";
    this.status = status;
    this.code = code;
  }
}
