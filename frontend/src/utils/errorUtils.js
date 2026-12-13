/**
 * Extracts a clean, user-friendly error message from an Axios/API error response.
 * Formats validation detail arrays produced by NestJS AllExceptionsFilter.
 */
export function getApiErrorMessage(error, fallbackMessage = 'Something went wrong. Please try again.') {
  if (!error) {
    return fallbackMessage;
  }

  // Network error or backend unreachable
  if (!error.response) {
    if (error.code === 'ECONNABORTED') {
      return 'Request timed out. Please check your connection and try again.';
    }
    return 'Unable to reach the server. Please make sure the backend is running.';
  }

  const data = error.response.data;

  if (data && Array.isArray(data.details) && data.details.length > 0) {
    return data.details[0];
  }

  if (data && typeof data.message === 'string' && data.message.trim()) {
    return data.message;
  }

  if (error.response.status === 401) {
    return 'Your session is invalid or has expired. Please sign in again.';
  }

  if (error.response.status === 403) {
    return 'Request blocked by security policy. Please refresh the page and try again.';
  }

  return fallbackMessage;
}
