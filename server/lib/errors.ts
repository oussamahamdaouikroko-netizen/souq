export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public details?: unknown,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export const apiError = (status: number, message: string, details?: unknown) =>
  new ApiError(status, message, details);

export const notFound = (what = 'Resource') => apiError(404, `${what} not found`);
export const unauthorized = (msg = 'Authentication required') => apiError(401, msg);
export const forbidden = (msg = 'You do not have permission to do that') => apiError(403, msg);
