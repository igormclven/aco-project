import { RELATIONSHIP_TYPES } from "@aco/schema";
import { describe, expect, it } from "vitest";
import {
  exposureBandForScore,
  METHODOLOGY_VERSION,
  RELATIONSHIP_TYPE_FACTORS,
  round4,
  scoreDataset,
} from "../src/index";
import {
  AS_OF,
  makeBundle,
  makeCase,
  makeInvolvement,
  makePerson,
  makeRelationship,
  profileFor,
} from "./fixtures";

describe("agregación saturante con múltiples aportes", () => {
  it("dos aportes de 0.40 dan 64 (no la suma lineal 80) y el tercero suma menos", () => {
    const cases = ["ACO-XX-2026-0001", "ACO-XX-2026-0002", "ACO-XX-2026-0003"].map((id) =>
      makeCase({
        id,
        involvements: [
          makeInvolvement({
            personId: "per_multi",
            role: "organizer",
            status: "trial",
            statusDate: AS_OF,
            sourceIds: ["src_a"],
          }),
        ],
      }),
    );

    const two = profileFor(
      scoreDataset(makeBundle({ persons: [makePerson("per_multi")], cases: cases.slice(0, 2) })),
      "per_multi",
    );
    expect(two.ownConduct.contributions.map((contribution) => contribution.weight)).toEqual([
      0.4, 0.4,
    ]);
    expect(two.ownConduct.score).toBe(64);
    expect(two.ownConduct.score).toBe(Math.round(100 * (1 - (1 - 0.4) * (1 - 0.4))));
    expect(two.ownConduct.score).not.toBe(80);
    expect(two.ownConduct.band).toBe("high");

    const three = profileFor(
      scoreDataset(makeBundle({ persons: [makePerson("per_multi")], cases })),
      "per_multi",
    );
    expect(three.ownConduct.contributions.map((contribution) => contribution.weight)).toEqual([
      0.4, 0.4, 0.4,
    ]);
    expect(three.ownConduct.score).toBe(78);
    expect(three.ownConduct.score).toBe(Math.round(100 * (1 - (1 - 0.4) * (1 - 0.4) * (1 - 0.4))));
    expect(three.ownConduct.score - two.ownConduct.score).toBeLessThan(64 - 40);
  });

  it("pesos distintos siguen la fórmula del producto complementario", () => {
    const bundle = makeBundle({
      persons: [makePerson("per_mixto")],
      cases: [
        makeCase({
          id: "ACO-XX-2026-0001",
          involvements: [
            makeInvolvement({
              personId: "per_mixto",
              status: "trial",
              statusDate: AS_OF,
              sourceIds: ["src_a"],
            }),
          ],
        }),
        makeCase({
          id: "ACO-XX-2026-0002",
          involvements: [
            makeInvolvement({
              personId: "per_mixto",
              status: "charges",
              statusDate: AS_OF,
              sourceIds: ["src_a"],
            }),
          ],
        }),
      ],
    });

    const profile = profileFor(scoreDataset(bundle), "per_mixto");
    expect(profile.ownConduct.contributions.map((contribution) => contribution.weight)).toEqual([
      0.4, 0.3,
    ]);
    expect(profile.ownConduct.score).toBe(58);
    expect(profile.ownConduct.score).toBe(Math.round(100 * (1 - 0.6 * 0.7)));
    expect(profile.ownConduct.score).not.toBe(70);
  });
});

describe("orden de contribuciones y desempates", () => {
  it("ordena conducta propia por peso descendente y, en empate, por caseId ascendente", () => {
    const bundle = makeBundle({
      persons: [makePerson("per_orden")],
      cases: [
        makeCase({
          id: "ACO-XX-2026-0003",
          involvements: [
            makeInvolvement({
              personId: "per_orden",
              status: "trial",
              statusDate: AS_OF,
              sourceIds: ["src_a"],
            }),
          ],
        }),
        makeCase({
          id: "ACO-XX-2026-0002",
          involvements: [
            makeInvolvement({
              personId: "per_orden",
              role: "collaborator",
              status: "trial",
              statusDate: AS_OF,
              sourceIds: ["src_a"],
            }),
          ],
        }),
        makeCase({
          id: "ACO-XX-2026-0001",
          involvements: [
            makeInvolvement({
              personId: "per_orden",
              role: "organizer",
              status: "charges",
              statusDate: AS_OF,
              sourceIds: ["src_a"],
            }),
          ],
        }),
      ],
    });

    const profile = profileFor(scoreDataset(bundle), "per_orden");
    expect(profile.ownConduct.contributions.map((contribution) => contribution.caseId)).toEqual([
      "ACO-XX-2026-0003",
      "ACO-XX-2026-0001",
      "ACO-XX-2026-0002",
    ]);
    expect(profile.ownConduct.contributions.map((contribution) => contribution.weight)).toEqual([
      0.4, 0.3, 0.3,
    ]);
    expect(profile.ownConduct.dominantStatus).toBe("trial");
    expect(profile.ownConduct.score).toBe(71);
  });

  it("dominantStatus en empate sale de la primera contribución tras desempatar por caseId", () => {
    const bundle = makeBundle({
      persons: [makePerson("per_empate")],
      cases: [
        makeCase({
          id: "ACO-XX-2026-0002",
          involvements: [
            makeInvolvement({
              personId: "per_empate",
              role: "collaborator",
              status: "trial",
              statusDate: AS_OF,
              sourceIds: ["src_a"],
            }),
          ],
        }),
        makeCase({
          id: "ACO-XX-2026-0001",
          involvements: [
            makeInvolvement({
              personId: "per_empate",
              role: "organizer",
              status: "charges",
              statusDate: AS_OF,
              sourceIds: ["src_a"],
            }),
          ],
        }),
      ],
    });

    const profile = profileFor(scoreDataset(bundle), "per_empate");
    expect(profile.ownConduct.contributions.map((contribution) => contribution.weight)).toEqual([
      0.3, 0.3,
    ]);
    expect(
      profile.ownConduct.contributions.map((contribution) => ({
        caseId: contribution.caseId,
        status: contribution.status,
      })),
    ).toEqual([
      { caseId: "ACO-XX-2026-0001", status: "charges" },
      { caseId: "ACO-XX-2026-0002", status: "trial" },
    ]);
    expect(profile.ownConduct.dominantStatus).toBe("charges");
    expect(profile.ownConduct.score).toBe(51);
  });

  it("ordena exposición por peso descendente, relationshipId ascendente y luego otherPersonId", () => {
    const persons = [
      makePerson("per_p"),
      makePerson("per_q1"),
      makePerson("per_q2"),
      makePerson("per_q3"),
    ];
    const cases = ["per_q1", "per_q2", "per_q3"].map((personId, index) =>
      makeCase({
        id: `ACO-XX-2026-000${index + 1}`,
        involvements: [
          makeInvolvement({
            personId,
            status: "trial",
            statusDate: AS_OF,
            sourceIds: ["src_a"],
          }),
        ],
      }),
    );
    const bundle = makeBundle({
      persons,
      cases,
      relationships: [
        makeRelationship({
          id: "rel_b",
          fromId: "per_p",
          toId: "per_q1",
          type: "spouse",
          status: "active",
          sourceIds: ["src_a"],
        }),
        makeRelationship({
          id: "rel_a",
          fromId: "per_p",
          toId: "per_q2",
          type: "spouse",
          status: "active",
          sourceIds: ["src_a"],
        }),
        makeRelationship({
          id: "rel_c",
          fromId: "per_p",
          toId: "per_q3",
          type: "other",
          status: "active",
          sourceIds: ["src_a"],
        }),
      ],
    });

    const profile = profileFor(scoreDataset(bundle), "per_p");
    expect(
      profile.networkExposure.contributions.map((contribution) => ({
        relationshipId: contribution.relationshipId,
        otherPersonId: contribution.otherPersonId,
        weight: contribution.weight,
      })),
    ).toEqual([
      { relationshipId: "rel_a", otherPersonId: "per_q2", weight: 0.32 },
      { relationshipId: "rel_b", otherPersonId: "per_q1", weight: 0.32 },
      { relationshipId: "rel_c", otherPersonId: "per_q3", weight: 0.06 },
    ]);
    expect(profile.networkExposure.score).toBe(
      Math.round(100 * (1 - (1 - 0.32) * (1 - 0.32) * (1 - 0.06))),
    );
    expect(profile.networkExposure.score).toBe(57);
    expect(profile.networkExposure.band).toBe("high");
  });

  it("desempata por otherPersonId si relationshipId coincide (ID duplicado sintético)", () => {
    const bundle = makeBundle({
      persons: [makePerson("per_p"), makePerson("per_q1"), makePerson("per_q2")],
      cases: [
        makeCase({
          id: "ACO-XX-2026-0001",
          involvements: [
            makeInvolvement({
              personId: "per_q2",
              status: "trial",
              statusDate: AS_OF,
              sourceIds: ["src_a"],
            }),
          ],
        }),
        makeCase({
          id: "ACO-XX-2026-0002",
          involvements: [
            makeInvolvement({
              personId: "per_q1",
              status: "trial",
              statusDate: AS_OF,
              sourceIds: ["src_a"],
            }),
          ],
        }),
      ],
      relationships: [
        makeRelationship({
          id: "rel_dup",
          fromId: "per_p",
          toId: "per_q2",
          type: "spouse",
          status: "active",
          sourceIds: ["src_a"],
        }),
        makeRelationship({
          id: "rel_dup",
          fromId: "per_p",
          toId: "per_q1",
          type: "spouse",
          status: "active",
          sourceIds: ["src_a"],
        }),
      ],
    });

    const profile = profileFor(scoreDataset(bundle), "per_p");
    expect(
      profile.networkExposure.contributions.map((contribution) => ({
        relationshipId: contribution.relationshipId,
        otherPersonId: contribution.otherPersonId,
        weight: contribution.weight,
      })),
    ).toEqual([
      { relationshipId: "rel_dup", otherPersonId: "per_q1", weight: 0.32 },
      { relationshipId: "rel_dup", otherPersonId: "per_q2", weight: 0.32 },
    ]);
  });
});

describe("exposición de entorno: relaciones persona–persona en ambos extremos", () => {
  it("varias relaciones persona–persona generan aportes para ambos extremos", () => {
    const bundle = makeBundle({
      persons: [makePerson("per_p"), makePerson("per_q1"), makePerson("per_q2")],
      cases: [
        makeCase({
          id: "ACO-XX-2026-0001",
          severity: 2,
          involvements: [
            makeInvolvement({
              personId: "per_p",
              status: "trial",
              statusDate: AS_OF,
              sourceIds: ["src_a"],
            }),
          ],
        }),
        makeCase({
          id: "ACO-XX-2026-0002",
          involvements: [
            makeInvolvement({
              personId: "per_q1",
              status: "trial",
              statusDate: AS_OF,
              sourceIds: ["src_a"],
            }),
          ],
        }),
        makeCase({
          id: "ACO-XX-2026-0003",
          involvements: [
            makeInvolvement({
              personId: "per_q2",
              status: "charges",
              statusDate: AS_OF,
              sourceIds: ["src_a"],
            }),
          ],
        }),
      ],
      relationships: [
        makeRelationship({
          id: "rel_p_q1",
          fromId: "per_p",
          toId: "per_q1",
          type: "spouse",
          status: "active",
          sourceIds: ["src_a"],
        }),
        makeRelationship({
          id: "rel_p_q2",
          fromId: "per_p",
          toId: "per_q2",
          type: "spouse",
          status: "active",
          sourceIds: ["src_a"],
        }),
      ],
    });

    const result = scoreDataset(bundle);
    const p = profileFor(result, "per_p");
    const q1 = profileFor(result, "per_q1");
    const q2 = profileFor(result, "per_q2");

    // Conducta propia: P=20, Q1=40, Q2=30.
    expect(p.ownConduct.score).toBe(20);
    expect(q1.ownConduct.score).toBe(40);
    expect(q2.ownConduct.score).toBe(30);

    expect(
      p.networkExposure.contributions.map((contribution) => ({
        relationshipId: contribution.relationshipId,
        otherPersonId: contribution.otherPersonId,
        otherScore: contribution.otherScore,
        weight: contribution.weight,
      })),
    ).toEqual([
      { relationshipId: "rel_p_q1", otherPersonId: "per_q1", otherScore: 40, weight: 0.32 },
      { relationshipId: "rel_p_q2", otherPersonId: "per_q2", otherScore: 30, weight: 0.24 },
    ]);
    expect(p.networkExposure.score).toBe(48);
    expect(p.networkExposure.band).toBe("high");

    // Cada extremo evaluado por separado con la conducta propia del otro.
    expect(q1.networkExposure).toEqual({
      score: 16,
      band: "low",
      contributions: [
        {
          relationshipId: "rel_p_q1",
          otherPersonId: "per_p",
          relationshipType: "spouse",
          relationshipStatus: "active",
          sourceTier: "A",
          otherScore: 20,
          factors: {
            relationshipType: 0.8,
            otherConduct: 0.2,
            source: 1,
            relationshipStatus: 1,
          },
          weight: 0.16,
        },
      ],
    });
    expect(q2.networkExposure).toEqual({
      score: 16,
      band: "low",
      contributions: [
        {
          relationshipId: "rel_p_q2",
          otherPersonId: "per_p",
          relationshipType: "spouse",
          relationshipStatus: "active",
          sourceTier: "A",
          otherScore: 20,
          factors: {
            relationshipType: 0.8,
            otherConduct: 0.2,
            source: 1,
            relationshipStatus: 1,
          },
          weight: 0.16,
        },
      ],
    });
  });

  it("ignora relaciones de una persona con una organización aunque la organización exista", () => {
    const bundle = makeBundle({
      persons: [makePerson("per_p")],
      organizations: [
        {
          id: "org_uno",
          name: "Organización Uno",
          kind: "company",
          jurisdiction: "XX",
          summary: "Organización sintética para pruebas de scoring.",
          sourceIds: ["src_a"],
          editorial: {
            reviewedBy: "synthetic-generator",
            reviewedAt: AS_OF,
            method: "synthetic",
            adultsOnlyConfirmed: true,
          },
        },
      ],
      relationships: [
        makeRelationship({
          id: "rel_org_p",
          fromId: "org_uno",
          toId: "per_p",
          type: "employee",
          status: "active",
          sourceIds: ["src_a"],
        }),
        makeRelationship({
          id: "rel_p_org",
          fromId: "per_p",
          toId: "org_uno",
          type: "shareholder",
          status: "active",
          sourceIds: ["src_a"],
        }),
      ],
    });

    const result = scoreDataset(bundle);
    expect(Object.keys(result.profiles)).toEqual(["per_p"]);
    expect(profileFor(result, "per_p").networkExposure).toEqual({
      score: 0,
      band: "none",
      contributions: [],
    });
  });
});

describe("factores individuales", () => {
  it("fuente B: factor 0.65; mezcla con C elige B", () => {
    const bundle = makeBundle({
      persons: [makePerson("per_p"), makePerson("per_q")],
      cases: [
        makeCase({
          id: "ACO-XX-2026-0001",
          involvements: [
            makeInvolvement({
              personId: "per_q",
              status: "final_conviction",
              statusDate: AS_OF,
              sourceIds: ["src_a"],
            }),
          ],
        }),
      ],
      relationships: [
        makeRelationship({
          id: "rel_b",
          fromId: "per_p",
          toId: "per_q",
          type: "sibling",
          status: "active",
          sourceIds: ["src_b", "src_c"],
        }),
      ],
    });

    const profile = profileFor(scoreDataset(bundle), "per_p");
    expect(profile.networkExposure.score).toBe(22);
    expect(profile.networkExposure.band).toBe("medium");
    expect(profile.networkExposure.contributions).toHaveLength(1);
    expect(profile.networkExposure.contributions[0]).toMatchObject({
      relationshipId: "rel_b",
      otherPersonId: "per_q",
      sourceTier: "B",
      otherScore: 85,
      weight: 0.221,
      factors: {
        relationshipType: 0.4,
        otherConduct: 0.85,
        source: 0.65,
        relationshipStatus: 1,
      },
    });
  });

  it("elige la mejor fuente entre varias en una participación", () => {
    const bundle = makeBundle({
      persons: [makePerson("per_ab"), makePerson("per_bc")],
      cases: [
        makeCase({
          id: "ACO-XX-2026-0001",
          involvements: [
            makeInvolvement({
              personId: "per_ab",
              status: "final_conviction",
              statusDate: AS_OF,
              sourceIds: ["src_b", "src_a"],
            }),
            makeInvolvement({
              personId: "per_bc",
              status: "final_conviction",
              statusDate: AS_OF,
              sourceIds: ["src_b", "src_c"],
            }),
          ],
        }),
      ],
    });

    const result = scoreDataset(bundle);
    const ab = profileFor(result, "per_ab");
    const bc = profileFor(result, "per_bc");

    expect(ab.ownConduct.contributions[0]).toMatchObject({
      sourceTier: "A",
      weight: 0.85,
      factors: { source: 1 },
    });
    expect(ab.ownConduct.score).toBe(85);

    expect(bc.ownConduct.contributions[0]).toMatchObject({
      sourceTier: "B",
      weight: 0.65,
      factors: { source: 0.65 },
    });
    expect(bc.ownConduct.score).toBe(65);
    expect(bc.ownConduct.band).toBe("high");
  });

  it("rol beneficiary: factor 0.70; resto de roles usan su factor", () => {
    const roles = [
      { role: "organizer", factor: 1, weight: 0.85 },
      { role: "perpetrator", factor: 0.95, weight: 0.85 },
      { role: "collaborator", factor: 0.75, weight: 0.75 },
      { role: "beneficiary", factor: 0.7, weight: 0.7 },
    ] as const;

    for (const { role, factor, weight } of roles) {
      const bundle = makeBundle({
        persons: [makePerson("per_rol")],
        cases: [
          makeCase({
            id: "ACO-XX-2026-0001",
            involvements: [
              makeInvolvement({
                personId: "per_rol",
                role,
                status: "final_conviction",
                statusDate: AS_OF,
                sourceIds: ["src_a"],
              }),
            ],
          }),
        ],
      });

      const profile = profileFor(scoreDataset(bundle), "per_rol");
      expect(profile.ownConduct.contributions[0]?.factors.role).toBe(factor);
      expect(profile.ownConduct.contributions[0]?.weight).toBe(weight);
      expect(profile.ownConduct.score).toBe(Math.round(100 * weight));
    }

    const beneficiaryBundle = makeBundle({
      persons: [makePerson("per_beneficiary")],
      cases: [
        makeCase({
          id: "ACO-XX-2026-0001",
          involvements: [
            makeInvolvement({
              personId: "per_beneficiary",
              role: "beneficiary",
              status: "final_conviction",
              statusDate: AS_OF,
              sourceIds: ["src_a"],
            }),
          ],
        }),
      ],
    });
    const beneficiary = profileFor(scoreDataset(beneficiaryBundle), "per_beneficiary");
    expect(beneficiary.ownConduct.score).toBe(70);
    expect(beneficiary.ownConduct.band).toBe("critical");
  });

  it("gravedad 1–5 aplica los factores 0.35, 0.50, 0.68, 0.84 y 1.00", () => {
    const cases = [
      { severity: 1, factor: 0.35, weight: 0.35, score: 35, band: "medium" },
      { severity: 2, factor: 0.5, weight: 0.5, score: 50, band: "high" },
      { severity: 3, factor: 0.68, weight: 0.68, score: 68, band: "high" },
      { severity: 4, factor: 0.84, weight: 0.84, score: 84, band: "critical" },
      { severity: 5, factor: 1, weight: 0.85, score: 85, band: "critical" },
    ] as const;

    for (const { severity, factor, weight, score, band } of cases) {
      const bundle = makeBundle({
        persons: [makePerson("per_gravedad")],
        cases: [
          makeCase({
            id: "ACO-XX-2026-0001",
            severity,
            involvements: [
              makeInvolvement({
                personId: "per_gravedad",
                status: "final_conviction",
                statusDate: AS_OF,
                sourceIds: ["src_a"],
              }),
            ],
          }),
        ],
      });

      const profile = profileFor(scoreDataset(bundle), "per_gravedad");
      expect(profile.ownConduct.contributions[0]).toMatchObject({
        severity,
        weight,
        factors: { severity: factor },
      });
      expect(profile.ownConduct.score).toBe(score);
      expect(profile.ownConduct.band).toBe(band);
    }
  });

  it("vigencia: fecha futura produce age 0 y recencia 1", () => {
    const bundle = makeBundle({
      persons: [makePerson("per_futura")],
      cases: [
        makeCase({
          id: "ACO-XX-2026-0001",
          involvements: [
            makeInvolvement({
              personId: "per_futura",
              status: "final_conviction",
              statusDate: "2027-05-01",
              sourceIds: ["src_a"],
            }),
          ],
        }),
      ],
    });

    const profile = profileFor(scoreDataset(bundle), "per_futura");
    expect(profile.ownConduct.contributions[0]).toMatchObject({
      statusDate: "2027-05-01",
      ageYears: 0,
      weight: 0.85,
      factors: { recency: 1 },
    });
    expect(profile.ownConduct.score).toBe(85);
  });

  it("vigencia: fecha antigua tiende al piso 0.60", () => {
    const statusDate = "1900-01-01";
    const bundle = makeBundle({
      persons: [makePerson("per_antigua")],
      cases: [
        makeCase({
          id: "ACO-XX-2026-0001",
          involvements: [
            makeInvolvement({
              personId: "per_antigua",
              status: "final_conviction",
              statusDate,
              sourceIds: ["src_a"],
            }),
          ],
        }),
      ],
    });

    const expectedAgeYears =
      (Date.parse(`${AS_OF}T00:00:00Z`) - Date.parse(`${statusDate}T00:00:00Z`)) /
      (1000 * 60 * 60 * 24 * 365.25);
    const expectedRecency = 0.6 + 0.4 * 2 ** (-expectedAgeYears / 10);
    const expectedWeight = round4(expectedRecency);

    const profile = profileFor(scoreDataset(bundle), "per_antigua");
    const contribution = profile.ownConduct.contributions[0];
    expect(contribution?.ageYears).toBeCloseTo(expectedAgeYears, 12);
    expect(contribution?.factors.recency).toBeCloseTo(expectedRecency, 12);
    expect(contribution?.factors.recency).toBeGreaterThanOrEqual(0.6);
    expect(contribution?.factors.recency).toBeLessThan(0.61);
    expect(contribution?.weight).toBe(expectedWeight);
    expect(profile.ownConduct.score).toBe(Math.round(100 * expectedWeight));
    expect(profile.ownConduct.score).toBe(60);
  });

  it("todas las transiciones de estado de participación aplican la tabla y excluyen las eximentes", () => {
    const statuses = [
      { status: "final_conviction", factor: 1, weight: 0.85, score: 85, band: "critical" },
      { status: "final_sanction", factor: 0.85, weight: 0.85, score: 85, band: "critical" },
      { status: "trial", factor: 0.4, weight: 0.4, score: 40, band: "medium" },
      { status: "charges", factor: 0.3, weight: 0.3, score: 30, band: "medium" },
      { status: "investigation", factor: 0.18, weight: 0.18, score: 18, band: "low" },
    ] as const;

    for (const { status, factor, weight, score, band } of statuses) {
      const bundle = makeBundle({
        persons: [makePerson("per_estado")],
        cases: [
          makeCase({
            id: "ACO-XX-2026-0001",
            involvements: [
              makeInvolvement({
                personId: "per_estado",
                status,
                statusDate: AS_OF,
                sourceIds: ["src_a"],
              }),
            ],
          }),
        ],
      });

      const profile = profileFor(scoreDataset(bundle), "per_estado");
      expect(profile.ownConduct.dominantStatus).toBe(status);
      expect(profile.ownConduct.excludedCount).toBe(0);
      expect(profile.ownConduct.contributions[0]).toMatchObject({
        status,
        weight,
        factors: { status: factor },
      });
      expect(profile.ownConduct.score).toBe(score);
      expect(profile.ownConduct.band).toBe(band);
    }

    for (const status of ["final_acquittal", "dismissed", "revoked"] as const) {
      const bundle = makeBundle({
        persons: [makePerson("per_eximente")],
        cases: [
          makeCase({
            id: "ACO-XX-2026-0001",
            involvements: [
              makeInvolvement({
                personId: "per_eximente",
                status,
                statusDate: AS_OF,
                sourceIds: ["src_a"],
              }),
            ],
          }),
        ],
      });

      const profile = profileFor(scoreDataset(bundle), "per_eximente");
      expect(profile.ownConduct).toEqual({
        score: 0,
        band: "none",
        dominantStatus: "none",
        contributions: [],
        excludedCount: 1,
      });
    }
  });

  it("todos los tipos de relación aplican su factor con fuente A y estado active", () => {
    const personIds = RELATIONSHIP_TYPES.map((_, index) => `per_tipo_${index + 1}`);
    const bundle = makeBundle({
      persons: [...personIds.map((id) => makePerson(id)), makePerson("per_q")],
      cases: [
        makeCase({
          id: "ACO-XX-2026-0001",
          involvements: [
            makeInvolvement({
              personId: "per_q",
              status: "trial",
              statusDate: AS_OF,
              sourceIds: ["src_a"],
            }),
          ],
        }),
      ],
      relationships: RELATIONSHIP_TYPES.map((type, index) =>
        makeRelationship({
          id: `rel_tipo_${index + 1}`,
          fromId: personIds[index] ?? "per_q",
          toId: "per_q",
          type,
          status: "active",
          sourceIds: ["src_a"],
        }),
      ),
    });

    const result = scoreDataset(bundle);
    expect(profileFor(result, "per_q").ownConduct.score).toBe(40);

    for (const [index, type] of RELATIONSHIP_TYPES.entries()) {
      const personId = personIds[index];
      if (personId === undefined) throw new Error("personId faltante");
      const profile = profileFor(result, personId);
      const factor = RELATIONSHIP_TYPE_FACTORS[type];
      const expectedWeight = round4(Math.min(factor * 0.4, 0.4));
      const expectedScore = Math.round(100 * expectedWeight);

      expect(profile.networkExposure.contributions).toHaveLength(1);
      expect(profile.networkExposure.contributions[0]).toMatchObject({
        relationshipId: `rel_tipo_${index + 1}`,
        otherPersonId: "per_q",
        relationshipType: type,
        relationshipStatus: "active",
        sourceTier: "A",
        otherScore: 40,
        weight: expectedWeight,
        factors: {
          relationshipType: factor,
          otherConduct: 0.4,
          source: 1,
          relationshipStatus: 1,
        },
      });
      expect(profile.networkExposure.score).toBe(expectedScore);
      expect(profile.networkExposure.band).toBe(exposureBandForScore(expectedScore));
    }
  });
});

describe("metadatos y exclusiones", () => {
  it("usa meta.asOf como fecha de referencia y no el reloj del sistema", () => {
    const asOf = "2025-06-30";
    const bundle = makeBundle({
      meta: { asOf },
      persons: [makePerson("per_meta")],
      cases: [
        makeCase({
          id: "ACO-XX-2026-0001",
          statusDate: asOf,
          involvements: [
            makeInvolvement({
              personId: "per_meta",
              status: "final_conviction",
              statusDate: asOf,
              sourceIds: ["src_a"],
            }),
          ],
        }),
      ],
    });

    const result = scoreDataset(bundle);
    expect(result.methodologyVersion).toBe(METHODOLOGY_VERSION);
    expect(result.referenceDate).toBe(asOf);
    const profile = profileFor(result, "per_meta");
    expect(profile.methodologyVersion).toBe(METHODOLOGY_VERSION);
    expect(profile.ownConduct.contributions[0]).toMatchObject({
      statusDate: asOf,
      ageYears: 0,
      weight: 0.85,
      factors: { recency: 1 },
    });
    expect(profile.ownConduct.score).toBe(85);
  });

  it("excludedCount cuenta solo exclusiones propias y no afecta aportes computables", () => {
    const bundle = makeBundle({
      persons: [makePerson("per_mixta")],
      cases: [
        makeCase({
          id: "ACO-XX-2026-0001",
          involvements: [
            makeInvolvement({
              personId: "per_mixta",
              status: "final_conviction",
              statusDate: AS_OF,
              sourceIds: ["src_a"],
            }),
          ],
        }),
        makeCase({
          id: "ACO-XX-2026-0002",
          involvements: [
            makeInvolvement({
              personId: "per_mixta",
              status: "final_acquittal",
              statusDate: AS_OF,
              sourceIds: ["src_a"],
            }),
          ],
        }),
        makeCase({
          id: "ACO-XX-2026-0003",
          involvements: [
            makeInvolvement({
              personId: "per_mixta",
              status: "final_conviction",
              statusDate: AS_OF,
              sourceIds: ["src_c"],
            }),
          ],
        }),
      ],
    });

    const profile = profileFor(scoreDataset(bundle), "per_mixta");
    expect(profile.ownConduct.excludedCount).toBe(2);
    expect(profile.ownConduct.contributions).toHaveLength(1);
    expect(profile.ownConduct.contributions[0]?.caseId).toBe("ACO-XX-2026-0001");
    expect(profile.ownConduct.score).toBe(85);
    expect(profile.ownConduct.dominantStatus).toBe("final_conviction");
  });
});
