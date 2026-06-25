import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";

interface LeadsOverTimePoint {
  date: string;
  count: number;
  autoRouted: number;
}
interface LeadsByScenarioPoint {
  scenario: string;
  count: number;
}
interface SourceBreakdownPoint {
  source: string;
  count: number;
}
interface ScoreDistributionPoint {
  bucket: string;
  count: number;
}
interface RouteCategoriesPoint {
  category: string;
  count: number;
}

function ymd(date: Date): string {
  return (
    `${date.getUTCFullYear()}` +
    `-${String(date.getUTCMonth() + 1).padStart(2, "0")}` +
    `-${String(date.getUTCDate()).padStart(2, "0")}`
  );
}

function bucketForScore(score: number): string {
  if (score >= 90) return "90-100";
  if (score >= 70) return "70-89";
  if (score >= 50) return "50-69";
  return "below-50";
}

// --- GET /api/stats ---
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const partnerId = searchParams.get("partnerId") || undefined;

    // ----- Partner-specific stats -----
    if (partnerId) {
      const partner = await db.partner.findUnique({ where: { id: partnerId } });
      if (!partner) {
        return NextResponse.json(
          { error: "partner_not_found" },
          { status: 404 }
        );
      }
      const leads = await db.lead.findMany({
        where: { assignedPartnerId: partnerId },
        orderBy: { createdAt: "desc" },
      });

      const counts = {
        new: 0,
        in_progress: 0,
        proposal_submitted: 0,
        won: 0,
      };
      let valueWonSum = 0;
      const byScenario: Record<string, number> = {};

      for (const l of leads) {
        if (l.status === "review_hold" || l.status === "auto_routed" || l.status === "routed") {
          counts.new++;
        } else if (l.status === "in_progress" || l.status === "qualified") {
          counts.in_progress++;
        } else if (l.status === "proposal_submitted") {
          counts.proposal_submitted++;
        } else if (l.status === "won") {
          counts.won++;
          valueWonSum += l.estimatedAnnualValue ?? 0;
        }
        byScenario[l.scenario] = (byScenario[l.scenario] || 0) + 1;
      }

      return NextResponse.json({
        partnerId,
        partnerName: partner.name,
        totalLeads: leads.length,
        statusCounts: counts,
        valueWonSum,
        leadsByScenario: Object.entries(byScenario).map(([scenario, count]) => ({
          scenario,
          count,
        })),
        recentLeads: leads.slice(0, 8),
      });
    }

    // ----- Dashboard-wide stats -----
    const allLeads = await db.lead.findMany({ orderBy: { createdAt: "desc" } });
    const allPartners = await db.partner.findMany({ where: { active: true } });

    const totalLeads = allLeads.length;
    const reviewHold = allLeads.filter((l) => l.status === "review_hold").length;
    const autoRouted = allLeads.filter((l) => l.status === "auto_routed").length;
    const activePartners = allPartners.length;

    // Leads over time — last 14 days
    const today = new Date();
    const dayBuckets: Map<string, LeadsOverTimePoint> = new Map();
    for (let i = 13; i >= 0; i--) {
      const d = new Date(today);
      d.setUTCDate(today.getUTCDate() - i);
      dayBuckets.set(ymd(d), { date: ymd(d), count: 0, autoRouted: 0 });
    }
    for (const l of allLeads) {
      const key = ymd(new Date(l.createdAt));
      const entry = dayBuckets.get(key);
      if (entry) {
        entry.count++;
        if (l.status === "auto_routed") entry.autoRouted++;
      }
    }
    const leadsOverTime = Array.from(dayBuckets.values());

    // Leads by scenario
    const scenarioMap: Record<string, number> = {};
    for (const l of allLeads) {
      scenarioMap[l.scenario] = (scenarioMap[l.scenario] || 0) + 1;
    }
    const leadsByScenario: LeadsByScenarioPoint[] = Object.entries(scenarioMap).map(
      ([scenario, count]) => ({ scenario, count })
    );

    // Source breakdown
    const sourceMap: Record<string, number> = {};
    for (const l of allLeads) {
      sourceMap[l.source] = (sourceMap[l.source] || 0) + 1;
    }
    const sourceBreakdown: SourceBreakdownPoint[] = Object.entries(sourceMap).map(
      ([source, count]) => ({ source, count })
    );

    // Score distribution
    const scoreBuckets: Record<string, number> = {
      "90-100": 0,
      "70-89": 0,
      "50-69": 0,
      "below-50": 0,
    };
    let scoreSum = 0;
    for (const l of allLeads) {
      const b = bucketForScore(l.score);
      scoreBuckets[b]++;
      scoreSum += l.score;
    }
    const scoreDistribution: ScoreDistributionPoint[] = Object.entries(scoreBuckets).map(
      ([bucket, count]) => ({ bucket, count })
    );
    const avgScore = totalLeads > 0 ? Math.round(scoreSum / totalLeads) : 0;

    // Route categories
    const routeCatMap: Record<string, number> = {};
    for (const l of allLeads) {
      const cat = l.routeCategory || "unspecified";
      routeCatMap[cat] = (routeCatMap[cat] || 0) + 1;
    }
    const routeCategories: RouteCategoriesPoint[] = Object.entries(routeCatMap).map(
      ([category, count]) => ({ category, count })
    );

    const recentLeads = allLeads.slice(0, 8);

    return NextResponse.json({
      totalLeads,
      reviewHold,
      autoRouted,
      activePartners,
      leadsOverTime,
      leadsByScenario,
      sourceBreakdown,
      scoreDistribution,
      avgScore,
      routeCategories,
      recentLeads,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "unknown_error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
