export type ErrorCode =
  | 'VALIDATION_ERROR'
  | 'INVALID_PIN'
  | 'ACCOUNT_NOT_FOUND'
  | 'DUPLICATE_EMAIL'
  | 'INSUFFICIENT_FUNDS'
  | 'ACCOUNT_LOCKED';

const STATUS: Record<ErrorCode, number> = {
  VALIDATION_ERROR: 400,
  INVALID_PIN: 401,
  ACCOUNT_NOT_FOUND: 404,
  DUPLICATE_EMAIL: 409,
  INSUFFICIENT_FUNDS: 422,
  ACCOUNT_LOCKED: 423,
};

export class ApiError extends Error {
  constructor(public code: ErrorCode, message: string) {
    super(message);
  }
  get status() { return STATUS[this.code]; }
}
