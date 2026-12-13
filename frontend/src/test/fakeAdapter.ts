import { AxiosError, type AxiosAdapter, type InternalAxiosRequestConfig } from 'axios';

export interface FakeReply {
  status: number;
  data?: unknown;
}

/**
 * An Axios adapter that answers from a script instead of the network, recording every
 * request it sees. Like Axios's real adapters, it rejects with an AxiosError for non-2xx.
 */
export function fakeAdapter(
  reply: FakeReply | ((config: InternalAxiosRequestConfig) => FakeReply),
) {
  const requests: InternalAxiosRequestConfig[] = [];
  const adapter: AxiosAdapter = async (config) => {
    requests.push(config);
    const { status, data } = typeof reply === 'function' ? reply(config) : reply;
    const response = { data, status, statusText: String(status), headers: {}, config };
    if (status >= 200 && status < 300) return response;
    throw new AxiosError(
      `Request failed with status code ${status}`,
      status >= 500 ? AxiosError.ERR_BAD_RESPONSE : AxiosError.ERR_BAD_REQUEST,
      config,
      null,
      response,
    );
  };
  return { adapter, requests };
}

/** An adapter that fails the way Axios does when the server can't be reached. */
export function networkFailureAdapter(code: string = AxiosError.ERR_NETWORK): AxiosAdapter {
  return async (config) => {
    throw new AxiosError('Network Error', code, config, {});
  };
}
