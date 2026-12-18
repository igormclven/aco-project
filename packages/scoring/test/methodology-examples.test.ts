import { describe, expect, it } from "vitest";
import { METHODOLOGY_VERSION, scoreDataset } from "../src/index";
import {
  AS_OF,
  makeBundle,
  makeCase,
  makeInvolvement,
  makePerson,
  makeRelationship,
  profileFor,
} from "./fixtures";

describe("ejemplos numéricos de docs/methodology.md §2.3 y §3", () => {
  it("condena firme, organizador, gravedad 5, fuente A: 0.85, score 85, critical", () => {
    const bundle = makeBundle({
      persons: [makePerson("per_alpha")],
      cases: [
        makeCase({
          id: "ACO-XX-2026-0001",
          severity: 5,
          involvements: [
            makeInvolvement({
              personId: "per_alpha",
              role: "organizer",
              status: "final_conviction",
              statusDate: AS_OF,
              sourceIds: ["src_a"],
            }),
          ],
        }),
      ],
    });

    const result = scoreDataset(bundle);
    expect(result.methodologyVersion).toBe(METHODOLOGY_VERSION);
    expect(result.referenceDate).toBe(AS_OF);

    const profile = profileFor(result, "per_alpha");
    expect(profile).toEqual({
      personId: "per_alpha",
      methodologyVersion: "1.0.0",
      ownConduct: {
        score: 85,
        band: "critical",
        dominantStatus: "final_conviction",
        excludedCount: 0,
        contributions: [
          {
            caseId: "ACO-XX-2026-0001",
            role: "organizer",
            status: "final_conviction",
            statusDate: AS_OF,
            severity: 5,
            sourceTier: "A",
            ageYears: 0,
            factors: { status: 1, role: 1, severity: 1, source: 1, recency: 1 },
            weight: 0.85,
          },
        ],
      },
      networkExposure: {
        score: 0,
        band: "none",
        contributions: [],
      },
    });
  });

  it("sanción firme, organizador, gravedad 4, fuente A: 0.714, score 71, critical", () => {
    const bundle = makeBundle({
      persons: [makePerson("per_beta")],
      cases: [
        makeCase({
          id: "ACO-XX-2026-0002",
          severity: 4,
          involvements: [
            makeInvolvement({
              personId: "per_beta",
              role: "organizer",
              status: "final_sanction",
              statusDate: AS_OF,
              sourceIds: ["src_a"],
            }),
          ],
        }),
      ],
    });

    const profile = profileFor(scoreDataset(bundle), "per_beta");
    expect(profile.ownConduct.score).toBe(71);
    expect(profile.ownConduct.band).toBe("critical");
    expect(profile.ownConduct.dominantStatus).toBe("final_sanction");
    expect(profile.ownConduct.excludedCount).toBe(0);
    expect(profile.ownConduct.contributions).toEqual([
      {
        caseId: "ACO-XX-2026-0002",
        role: "organizer",
        status: "final_sanction",
        statusDate: AS_OF,
        severity: 4,
        sourceTier: "A",
        ageYears: 0,
        factors: { status: 0.85, role: 1, severity: 0.84, source: 1, recency: 1 },
        weight: 0.714,
      },
    ]);
  });

  it("acusación (charges), colaborador, gravedad 3, fuente B: 0.0995, score 10, low", () => {
    const bundle = makeBundle({
      persons: [makePerson("per_gamma")],
      cases: [
        makeCase({
          id: "ACO-XX-2026-0003",
          severity: 3,
          involvements: [
            makeInvolvement({
              personId: "per_gamma",
              role: "collaborator",
              status: "charges",
              statusDate: AS_OF,
              sourceIds: ["src_b"],
            }),
          ],
        }),
      ],
    });

    const profile = profileFor(scoreDataset(bundle), "per_gamma");
    expect(profile.ownConduct.score).toBe(10);
    expect(profile.ownConduct.band).toBe("low");
    expect(profile.ownConduct.contributions).toEqual([
      {
        caseId: "ACO-XX-2026-0003",
        role: "collaborator",
        status: "charges",
        statusDate: AS_OF,
        severity: 3,
        sourceTier: "B",
        ageYears: 0,
        factors: { status: 0.3, role: 0.75, severity: 0.68, source: 0.65, recency: 1 },
        weight: 0.0995,
      },
    ]);
  });

  it("absolución firme: participación excluida, score 0, banda none", () => {
    const bundle = makeBundle({
      persons: [makePerson("per_delta")],
      cases: [
        makeCase({
          id: "ACO-XX-2026-0004",
          involvements: [
            makeInvolvement({
              personId: "per_delta",
              status: "final_acquittal",
              statusDate: AS_OF,
              sourceIds: ["src_a"],
            }),
          ],
        }),
      ],
    });

    const profile = profileFor(scoreDataset(bundle), "per_delta");
    expect(profile.ownConduct).toEqual({
      score: 0,
      band: "none",
      dominantStatus: "none",
      contributions: [],
      excludedCount: 1,
    });
  });

  it("cónyuge de persona con conducta propia 85: tope 0.40, score 40, medium", () => {
    const bundle = makeBundle({
      persons: [makePerson("per_p"), makePerson("per_q")],
      cases: [
        makeCase({
          id: "ACO-XX-2026-0001",
          severity: 5,
          involvements: [
            makeInvolvement({
              personId: "per_q",
              role: "organizer",
              status: "final_conviction",
              statusDate: AS_OF,
              sourceIds: ["src_a"],
            }),
          ],
        }),
      ],
      relationships: [
        makeRelationship({
          id: "rel_spouse",
          fromId: "per_p",
          toId: "per_q",
          type: "spouse",
          status: "active",
          sourceIds: ["src_a"],
        }),
      ],
    });

    const result = scoreDataset(bundle);
    const p = profileFor(result, "per_p");
    const q = profileFor(result, "per_q");

    expect(p.ownConduct).toEqual({
      score: 0,
      band: "none",
      dominantStatus: "none",
      contributions: [],
      excludedCount: 0,
    });
    expect(p.networkExposure).toEqual({
      score: 40,
      band: "medium",
      contributions: [
        {
          relationshipId: "rel_spouse",
          otherPersonId: "per_q",
          relationshipType: "spouse",
          relationshipStatus: "active",
          sourceTier: "A",
          otherScore: 85,
          factors: {
            relationshipType: 0.8,
            otherConduct: 0.85,
            source: 1,
            relationshipStatus: 1,
          },
          weight: 0.4,
        },
      ],
    });

    // Q no recibe aporte de P porque la conducta propia de P es 0.
    expect(q.ownConduct.score).toBe(85);
    expect(q.networkExposure).toEqual({ score: 0, band: "none", contributions: [] });
  });
});
