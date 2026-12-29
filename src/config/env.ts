import { z } from "zod";

const emptyToUndefined = (value: unknown) =>
  typeof value === "string" && value.trim() === "" ? undefined : value;

const schema = z.object({
  VITE_APP_NAME: z.preprocess(
    emptyToUndefined,
    z.string().min(1).default("Remittance Agent Administration Portal"),
  ),
  VITE_API_BASE_URL: z.preprocess(
    emptyToUndefined,
    z
      .string()
      .refine(
        (value) => value.startsWith("/") || z.string().url().safeParse(value).success,
        "Must be an absolute URL or a root-relative path starting with /",
      )
      .default("http://localhost:8080/api/v1"),
  ),
  VITE_AUTHORITY_URL: z.string().default(""),
  VITE_AUTH_CLIENT_ID: z.string().default(""),
  VITE_AUTH_REDIRECT_URI: z.preprocess(
    emptyToUndefined,
    z.string().url().default("http://localhost:5173/auth/callback"),
  ),
  VITE_ENABLE_API_MOCKS: z.enum(["true", "false"]).default("false"),
  VITE_DEFAULT_PAGE_SIZE: z.coerce.number().int().positive().default(25),
});

const result = schema.safeParse(import.meta.env);

export const env = result.success
  ? {
      appName: result.data.VITE_APP_NAME,
      apiBaseUrl: result.data.VITE_API_BASE_URL.replace(/\/$/, ""),
      authorityUrl: result.data.VITE_AUTHORITY_URL,
      authClientId: result.data.VITE_AUTH_CLIENT_ID,
      authRedirectUri: result.data.VITE_AUTH_REDIRECT_URI,
      enableApiMocks: result.data.VITE_ENABLE_API_MOCKS === "true",
      defaultPageSize: result.data.VITE_DEFAULT_PAGE_SIZE,
    }
  : null;

export const envError = result.success ? null : result.error.flatten().fieldErrors;
