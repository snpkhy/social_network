// Test helper: answers an axios instance's requests without a network.
import {
  AxiosError,
  type AxiosInstance,
  type AxiosResponse,
  type InternalAxiosRequestConfig,
} from "axios";

export interface FakeReply {
  status: number;
  data?: unknown;
}

export type FakeHandler = (
  request: InternalAxiosRequestConfig,
) => FakeReply | Promise<FakeReply>;

/** Replaces the transport; returns every request it received, in order. */
export const fakeServer = (http: AxiosInstance, handler: FakeHandler) => {
  const requests: InternalAxiosRequestConfig[] = [];
  http.defaults.adapter = async (config) => {
    requests.push(config);
    const { status, data } = await handler(config);
    const response: AxiosResponse = {
      data,
      status,
      statusText: String(status),
      headers: {},
      config,
    };
    if (status >= 400) {
      throw new AxiosError(
        `Request failed with status code ${status}`,
        AxiosError.ERR_BAD_REQUEST,
        config,
        null,
        response,
      );
    }
    return response;
  };
  return requests;
};

/** The JSON body a request was sent with. */
export const jsonBody = (request: InternalAxiosRequestConfig): unknown =>
  typeof request.data === "string" ? JSON.parse(request.data) : request.data;
