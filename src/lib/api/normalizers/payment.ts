import { ManualPaymentSubmission } from "@/types";

export function normalizePaymentSubmission(raw: any): ManualPaymentSubmission {
  if (!raw) return {} as ManualPaymentSubmission;

  const id = raw.id || raw._id || "";
  const shopId =
    raw.shopId ||
    raw.shop_id ||
    raw.shop?._id ||
    raw.shop?.id ||
    raw.userId ||
    raw.user_id ||
    "";

  const shopName =
    raw.shopName ||
    raw.shop_name ||
    raw.shop?.name ||
    raw.shop?.shopName ||
    raw.shop?.title ||
    raw.user?.shopName ||
    raw.user?.name ||
    raw.businessName ||
    raw.companyName ||
    "";

  const packageId =
    raw.packageId ||
    raw.package_id ||
    raw.package?._id ||
    raw.package?.id ||
    raw.package ||
    "premium_monthly";

  let packageName =
    raw.packageName ||
    raw.package_name ||
    raw.package?.name ||
    raw.package?.title ||
    raw.planName ||
    raw.plan ||
    "";

  if (!packageName || packageName === packageId) {
    if (typeof packageId === "string") {
      if (packageId.includes("year")) {
        packageName = "Premium Yearly";
      } else if (packageId.includes("month") || packageId.includes("premium")) {
        packageName = "Premium Monthly";
      } else if (packageId.includes("standard")) {
        packageName = "Standard Plan";
      } else if (packageId.includes("free")) {
        packageName = "Free Plan";
      } else {
        packageName = packageId
          .replace(/_/g, " ")
          .replace(/\b\w/g, (c) => c.toUpperCase());
      }
    }
  }

  const amount = Number(raw.amount ?? raw.price ?? 0);
  const paymentMethod =
    raw.paymentMethod || raw.method || raw.payment_method || "manual_bkash";
  const transactionId =
    raw.transactionId ||
    raw.transaction_id ||
    raw.trxId ||
    raw.trx_id ||
    raw.txId ||
    "";
  const senderPhone =
    raw.senderPhone ||
    raw.sender_phone ||
    raw.accountNo ||
    raw.account_no ||
    raw.phone ||
    "";
  const status = (raw.status || "pending").toLowerCase();
  const submittedAt =
    raw.submittedAt ||
    raw.createdAt ||
    raw.created_at ||
    new Date().toISOString();

  return {
    id,
    shopId,
    shopName,
    packageId,
    packageName,
    amount,
    paymentMethod,
    transactionId,
    trxId: transactionId,
    senderPhone,
    accountNo: senderPhone,
    status,
    submittedAt,
    createdAt: submittedAt,
    approvedAt: raw.approvedAt || raw.approved_at || null,
    rejectionReason: raw.rejectionReason || raw.rejection_reason || null,
  };
}
