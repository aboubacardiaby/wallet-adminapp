import { apiRequest } from "../../api/httpClient";
import type { AdminUser, AdminUserPage } from "../users/types";
import type { KycPage, KycSubmission } from "./types";

const VALID_KYC_STATUSES = new Set<KycSubmission["status"]>([
  "pending",
  "under_review",
  "verified",
  "rejected",
]);

function normalizeKycStatus(value: unknown): KycSubmission["status"] {
  if (typeof value === "string" && VALID_KYC_STATUSES.has(value as KycSubmission["status"])) {
    return value as KycSubmission["status"];
  }
  return "pending";
}

function asString(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function userToKycFallback(user: AdminUser): KycSubmission {
  const phone = asString(user.phone_number);
  const fullName = asString(user.full_name) || phone || asString(user.email) || user.id;
  const createdAt = asString(user.created_at) || asString(user.updated_at);
  return {
    id: user.id,
    user_id: user.id,
    user_name: asString(user.full_name) || null,
    user_phone: phone || null,
    full_name: fullName,
    date_of_birth: asString(user.date_of_birth),
    nationality: "",
    address: asString(user.street),
    city: asString(user.city),
    region: asString(user.region),
    country: asString(user.country),
    id_type: asString(user.national_id_type),
    id_number: asString(user.national_id_number),
    id_expiry: "",
    id_front_url: "",
    id_back_url: "",
    selfie_url: "",
    status: normalizeKycStatus(user.kyc_status),
    submitted_at: createdAt,
    updated_at: asString(user.updated_at) || createdAt,
    source: "user",
  };
}

export const kycApi = {
  list: async (params: Record<string, unknown>): Promise<KycPage> => {
    const kycStatus = typeof params.kyc_status === "string" && params.kyc_status ? params.kyc_status : undefined;
    const [kycPage, usersPage] = await Promise.all([
      apiRequest<KycPage>({ url: "/admin/kyc", params }),
      apiRequest<AdminUserPage>({
        url: "/admin/users",
        params: { kyc_status: kycStatus, page: 1, limit: 100 },
      }).catch(() => ({ users: [], total: 0, page: 1, pages: 0 })),
    ]);

    const submissions: KycSubmission[] = (kycPage.submissions || []).map((item) => ({
      ...item,
      source: "submission",
    }));
    const submittedUserIds = new Set(submissions.map((item) => item.user_id));
    const userFallbacks = (usersPage.users || [])
      .filter((user) => !submittedUserIds.has(user.id))
      .map(userToKycFallback);

    const combined = [...submissions, ...userFallbacks];
    return {
      submissions: combined,
      total: combined.length,
      page: kycPage.page || 1,
      pages: Math.max(kycPage.pages || 0, combined.length ? 1 : 0),
    };
  },
  review: (
    id: string,
    value: { action: "approve" | "reject"; rejection_reason?: string; reviewer_id: string },
  ) =>
    apiRequest<{ message: string; status: string }>({
      url: `/admin/kyc/submissions/${id}/review`,
      method: "PUT",
      data: value,
    }),
  reviewUser: (userId: string, action: "approve" | "reject") =>
    apiRequest<{ message: string; user_id: string }>({
      url: `/admin/users/${userId}/status`,
      method: "PUT",
      data: { kyc_status: action === "approve" ? "verified" : "rejected" },
    }),
};
