const { VITE_API_URL: baseUrl = "" } = import.meta.env;

export class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

const request = async (token, method, path, body) => {
  let res;
  try {
    res = await fetch(`${baseUrl}${path}`, {
      method,
      headers: {
        "Content-Type": "application/json",
        ...(token && { Authorization: `Bearer ${token}` }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(8000),
    });
  } catch (err) {
    throw new ApiError(0, err.name === "TimeoutError" ? "The server took too long to answer" : "Network error");
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const { error = res.statusText, message = "" } = data;
    throw new ApiError(res.status, res.status === 401 ? "Your session expired, sign in again" : error || message);
  }
  return data;
};

const enc = encodeURIComponent;

export const listCoffees = (token, cursor) =>
  request(token, "GET", `/coffee?limit=20${cursor ? `&cursor=${enc(cursor)}` : ""}`);
export const getCoffee = (token, id) => request(token, "GET", `/coffee/${enc(id)}`);
export const createCoffee = (token, coffee) => request(token, "POST", "/coffee", coffee);
export const updateCoffee = (token, id, patch) => request(token, "PUT", `/coffee/${enc(id)}`, patch);
export const deleteCoffee = (token, id) => request(token, "DELETE", `/coffee/${enc(id)}`);
