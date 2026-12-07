// Every API error looks like { "error": "<code>", "message": "<text>" }.
export function fail(statusCode, code, message) {
  return Object.assign(new Error(message), { statusCode, code, expected: true });
}
