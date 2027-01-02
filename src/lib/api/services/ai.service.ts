import { ApiEndpoints } from "../endpoints";
import { apiClient, extractApiErrorMessage } from "../httpClient";
import { normalizeAiQuota } from "../normalizers/ai";
import {
  AIBusinessAdvice,
  AICustomerCreditScore,
  AIDemandForecast,
  AIQuotaStatus,
} from "@/types";

export const AIService = {
  async getDemandForecast(): Promise<AIDemandForecast[]> {
    try {
      const res = await apiClient.get(ApiEndpoints.aiPredictDemand);
      const raw = res.data?.data || res.data;

      if (Array.isArray(raw)) {
        return raw;
      }

      if (raw && typeof raw === "object") {
        // Normalize quota metadata if callers inspect raw shape elsewhere
        if (raw.quota) {
          raw.quota = normalizeAiQuota(raw.quota);
        }
        const forecastObj = raw.forecast || raw;
        const trending: AIDemandForecast[] = Array.isArray(forecastObj.topTrendingProducts)
          ? forecastObj.topTrendingProducts.map((item: any, idx: number) => ({
              productId: item.productId || item.id || `trend_${idx + 1}`,
              productName: item.name || item.productName || "Product",
              currentStock: typeof item.stock === "number" ? item.stock : 0,
              predictedDemandNext30Days:
                typeof item.predictedDemandNext30Days === "number"
                  ? item.predictedDemandNext30Days
                  : 0,
              riskLevel: (item.riskLevel === "HIGH_DEFICIT" ||
              item.riskLevel === "OVERSTOCKED" ||
              item.riskLevel === "OPTIMAL"
                ? item.riskLevel
                : item.forecastedDemand === "HIGH"
                ? "HIGH_DEFICIT"
                : "OPTIMAL") as "HIGH_DEFICIT" | "OPTIMAL" | "OVERSTOCKED",
              recommendedOrderQuantity:
                typeof item.recommendedOrderQuantity === "number"
                  ? item.recommendedOrderQuantity
                  : 0,
              reasoning:
                item.reason ||
                item.reasoning ||
                "Demand forecast based on recent sales velocity.",
            }))
          : [];

        const slow: AIDemandForecast[] = Array.isArray(forecastObj.slowMovingRiskProducts)
          ? forecastObj.slowMovingRiskProducts.map((item: any, idx: number) => ({
              productId: item.productId || item.id || `slow_${idx + 1}`,
              productName: item.name || item.productName || "Product",
              currentStock: typeof item.stock === "number" ? item.stock : 0,
              predictedDemandNext30Days:
                typeof item.predictedDemandNext30Days === "number"
                  ? item.predictedDemandNext30Days
                  : 0,
              riskLevel: "OVERSTOCKED" as const,
              recommendedOrderQuantity:
                typeof item.recommendedOrderQuantity === "number"
                  ? item.recommendedOrderQuantity
                  : 0,
              reasoning:
                item.reason ||
                item.reasoning ||
                "Slow moving stock with dead inventory risk.",
            }))
          : [];

        return [...trending, ...slow];
      }

      return [];
    } catch (err: any) {
      throw new Error(extractApiErrorMessage(err, "Failed to load AI demand forecast."));
    }
  },

  async getCustomerCreditScore(customerId: string): Promise<AICustomerCreditScore> {
    try {
      const res = await apiClient.get(ApiEndpoints.aiCustomerCreditScore(customerId));
      const raw = res.data?.data || res.data;
      if (raw && typeof raw === "object") {
        if (raw.assessment) {
          return {
            customerId: raw.customerId || customerId,
            customerName: raw.customerName || "Customer",
            creditScore: raw.assessment.reliabilityScore ?? 0,
            riskTier: raw.assessment.creditRiskLevel || "MEDIUM_RISK",
            maxCreditLimit: raw.assessment.maxRecommendedDueLimit ?? 0,
            repaymentProbability: `${raw.assessment.reliabilityScore ?? 0}%`,
            summary: raw.assessment.aiSummary || "",
          };
        }
        return raw;
      }
      throw new Error("Invalid credit score response");
    } catch (err: any) {
      throw new Error(extractApiErrorMessage(err, "Failed to fetch AI customer credit score."));
    }
  },

  async getBusinessAdvisor(): Promise<AIBusinessAdvice> {
    try {
      const res = await apiClient.get(ApiEndpoints.aiBusinessAdvisor);
      const raw = res.data?.data || res.data;
      if (raw && typeof raw === "object") {
        if (raw.headline && Array.isArray(raw.insights)) {
          return raw;
        }

        const adviceObj = raw.advice || raw;
        if (adviceObj) {
          const insights: AIBusinessAdvice["insights"] = [];
          if (Array.isArray(adviceObj.growthOpportunities)) {
            adviceObj.growthOpportunities.forEach((opp: string, idx: number) => {
              insights.push({
                category: (idx % 2 === 0 ? "Revenue" : "Customer Retention") as any,
                observation: opp,
                actionableStep: opp,
                potentialImpact: "Growth Opportunity",
              });
            });
          }
          if (Array.isArray(adviceObj.actionableTips)) {
            adviceObj.actionableTips.forEach((tip: string, idx: number) => {
              insights.push({
                category: (idx % 2 === 0 ? "Inventory" : "Expenses") as any,
                observation: tip,
                actionableStep: tip,
                potentialImpact: idx % 2 === 0 ? "High Efficiency" : "Cost Reduction",
              });
            });
          }

          if (insights.length > 0) {
            return {
              headline: `Shop Health Grade: ${adviceObj.healthGrade || "N/A"} — Gemini AI Strategy Insights`,
              insights,
            };
          }
        }
      }

      return {
        headline: "Weekly AI Intelligence & Profit Optimization Insights",
        insights: [],
      };
    } catch (err: any) {
      throw new Error(extractApiErrorMessage(err, "Failed to load AI business advisor insights."));
    }
  },

  async getQuotaStatus(): Promise<AIQuotaStatus> {
    try {
      const res = await apiClient.get(ApiEndpoints.aiQuotaStatus);
      const raw = res.data?.data || res.data;
      return (
        normalizeAiQuota(raw) || {
          shopId: "",
          monthlyLimit: 1,
          usedThisMonth: 0,
          remainingThisMonth: 1,
          isLimitReached: false,
          resetsAt: new Date(Date.now() + 30 * 86400000).toISOString(),
        }
      );
    } catch (err: any) {
      throw new Error(extractApiErrorMessage(err, "Failed to check AI quota status."));
    }
  },
};
