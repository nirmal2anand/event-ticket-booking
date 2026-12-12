import {
  AxiosError,
  AxiosHeaders,
  type AxiosInstance,
} from "axios";
import {
  afterAll,
  afterEach,
  beforeAll,
  describe,
  expect,
  it,
  vi,
} from "vitest";

const apiUrl = "http://localhost:3000/api";
let apiClient: AxiosInstance;
let originalAdapter: AxiosInstance["defaults"]["adapter"];

beforeAll(async () => {
  vi.stubEnv("VITE_API_URL", apiUrl);
  ({ default: apiClient } = await import("./client"));
  originalAdapter = apiClient.defaults.adapter;
});

afterEach(() => {
  localStorage.clear();
  apiClient.defaults.adapter = originalAdapter;
});

afterAll(() => {
  vi.unstubAllEnvs();
});

describe("API client", () => {
  it("uses the configured API URL", () => {
    expect(apiClient.defaults.baseURL).toBe(apiUrl);
  });

  it("sends the stored JWT as a Bearer authorization header", async () => {
    localStorage.setItem("token", "test-jwt");
    let authorization: unknown;
    apiClient.defaults.adapter = async (config) => {
      authorization = config.headers.get("Authorization") ?? undefined;
      return {
        data: {},
        status: 200,
        statusText: "OK",
        headers: new AxiosHeaders(),
        config,
      };
    };

    await apiClient.get("/events");

    expect(authorization).toBe("Bearer test-jwt");
  });

  it("does not send an authorization header without a stored token", async () => {
    let authorization: unknown;
    apiClient.defaults.adapter = async (config) => {
      authorization = config.headers.get("Authorization") ?? undefined;
      return {
        data: {},
        status: 200,
        statusText: "OK",
        headers: new AxiosHeaders(),
        config,
      };
    };

    await apiClient.get("/events");

    expect(authorization).toBeUndefined();
  });

  it("clears the stored token and user after a 401 response", async () => {
    localStorage.setItem("token", "expired-jwt");
    localStorage.setItem("user", JSON.stringify({ id: "user-1" }));
    apiClient.defaults.adapter = async (config) => {
      const response = {
        data: {},
        status: 401,
        statusText: "Unauthorized",
        headers: new AxiosHeaders(),
        config,
      };
      return Promise.reject(
        new AxiosError("Unauthorized", "ERR_BAD_REQUEST", config, undefined, response),
      );
    };

    await expect(apiClient.get("/protected")).rejects.toMatchObject({
      response: { status: 401 },
    });

    expect(localStorage.getItem("token")).toBeNull();
    expect(localStorage.getItem("user")).toBeNull();
  });
});
