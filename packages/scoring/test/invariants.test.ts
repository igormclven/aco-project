import { describe, expect, it } from "vitest";
import { exposureBandForScore, ownBandForScore, scoreDataset } from "../src/index";
import {
  AS_OF,
  makeBundle,
  makeCase,
  makeInvolvement,
  makeOrganization,
  makePerson,
  makeRelationship,
  makeSignal,
  profileFor,
} from "./fixtures";

describe("invariantes obligatorias (docs/methodology.md §4)", () => {
  it("1. persona sin casos ni vínculos computables: ambos ejes en 0, bandas none y contribuciones vacías", () => {
    const result = scoreDataset(makeBundle({ persons: [makePerson("per_solo")] }));
    expect(result).toEqual({
      methodologyVersion: "1.0.0",
      referenceDate: AS_OF,
      profiles: {
        per_solo: {
          personId: "per_solo",
          methodologyVersion: "1.0.0",
          ownConduct: {
            score: 0,
            band: "none",
            dominantStatus: "none",
            contributions: [],
            excludedCount: 0,
          },
          networkExposure: { score: 0, band: "none", contributions: [] },
        },
      },
    });
  });

  it("2. absuelta, archivada o revocada en todos sus casos: score 0, band none y excludedCount completo", () => {
    const statuses = ["final_acquittal", "dismissed", "revoked"] as const;
    const bundle = makeBundle({
      persons: [makePerson("per_absuelta")],
      cases: statuses.map((status, index) =>
        makeCase({
          id: `ACO-XX-2026-000${index + 1}`,
          involvements: [
            makeInvolvement({
              personId: "per_absuelta",
              status,
              statusDate: AS_OF,
              sourceIds: ["src_a"],
            }),
          ],
        }),
      ),
    });

    const profile = profileFor(scoreDataset(bundle), "per_absuelta");
    expect(profile.ownConduct).toEqual({
      score: 0,
      band: "none",
      dominantStatus: "none",
      contributions: [],
      excludedCount: 3,
    });
    expect(profile.networkExposure).toEqual({ score: 0, band: "none", contributions: [] });
  });

  it("3. fuente C en participación o relación: no produce aporte", () => {
    const bundle = makeBundle({
      persons: [makePerson("per_p"), makePerson("per_q")],
      cases: [
        makeCase({
          id: "ACO-XX-2026-0001",
          involvements: [
            makeInvolvement({
              personId: "per_p",
              status: "final_conviction",
              statusDate: AS_OF,
              sourceIds: ["src_c"],
            }),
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
          id: "rel_c",
          fromId: "per_p",
          toId: "per_q",
          type: "spouse",
          status: "active",
          sourceIds: ["src_c"],
        }),
      ],
    });

    const result = scoreDataset(bundle);
    const p = profileFor(result, "per_p");
    expect(p.ownConduct).toEqual({
      score: 0,
      band: "none",
      dominantStatus: "none",
      contributions: [],
      excludedCount: 1,
    });
    expect(p.networkExposure).toEqual({ score: 0, band: "none", contributions: [] });

    const q = profileFor(result, "per_q");
    expect(q.networkExposure).toEqual({ score: 0, band: "none", contributions: [] });
  });

  it("4. fuente C en un caso (participación inválida por contrato): el motor la trata como aporte 0", () => {
    const bundle = makeBundle({
      persons: [makePerson("per_invalida")],
      cases: [
        makeCase({
          id: "ACO-XX-2026-0001",
          sourceIds: ["src_c"],
          involvements: [
            makeInvolvement({
              personId: "per_invalida",
              status: "final_conviction",
              statusDate: AS_OF,
              sourceIds: ["src_c"],
            }),
          ],
        }),
      ],
    });

    const profile = profileFor(scoreDataset(bundle), "per_invalida");
    expect(profile.ownConduct.score).toBe(0);
    expect(profile.ownConduct.band).toBe("none");
    expect(profile.ownConduct.dominantStatus).toBe("none");
    expect(profile.ownConduct.contributions).toEqual([]);
    expect(profile.ownConduct.excludedCount).toBe(1);
  });

  it("5. un señalamiento (Signal) nunca cambia ningún eje", () => {
    const baseParts = {
      persons: [makePerson("per_p"), makePerson("per_q")],
      cases: [
        makeCase({
          id: "ACO-XX-2026-0001",
          involvements: [
            makeInvolvement({
              personId: "per_p",
              status: "trial",
              statusDate: AS_OF,
              sourceIds: ["src_a"],
            }),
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
          id: "rel_1",
          fromId: "per_p",
          toId: "per_q",
          type: "business_partner",
          status: "active",
          sourceIds: ["src_a"],
        }),
      ],
    };

    const withoutSignal = scoreDataset(makeBundle(baseParts));
    const withSignal = scoreDataset(
      makeBundle({
        ...baseParts,
        signals: [makeSignal("sig_1", "per_p", ["src_a"]), makeSignal("sig_2", "per_q", ["src_c"])],
      }),
    );

    expect(withSignal).toEqual(withoutSignal);
    expect(JSON.stringify(withSignal)).toBe(JSON.stringify(withoutSignal));
  });

  it("6. la exposición de entorno de Q no afecta la de P: solo usa Q.ownConduct.score", () => {
    const persons = [makePerson("per_p"), makePerson("per_q"), makePerson("per_r")];
    const cases = [
      makeCase({
        id: "ACO-XX-2026-0001",
        involvements: [
          makeInvolvement({
            personId: "per_r",
            status: "final_conviction",
            statusDate: AS_OF,
            sourceIds: ["src_a"],
          }),
        ],
      }),
    ];
    const relationships = [
      makeRelationship({
        id: "rel_pq",
        fromId: "per_p",
        toId: "per_q",
        type: "spouse",
        status: "active",
        sourceIds: ["src_a"],
      }),
    ];
    const baseBundle = makeBundle({ persons, cases, relationships });
    const withQrBundle = makeBundle({
      persons,
      cases,
      relationships: [
        ...relationships,
        makeRelationship({
          id: "rel_qr",
          fromId: "per_q",
          toId: "per_r",
          type: "spouse",
          status: "active",
          sourceIds: ["src_a"],
        }),
      ],
    });

    const baseResult = scoreDataset(baseBundle);
    const withQrResult = scoreDataset(withQrBundle);

    const qBase = profileFor(baseResult, "per_q");
    const qWithQr = profileFor(withQrResult, "per_q");
    expect(qBase.networkExposure.score).toBe(0);
    expect(qBase.networkExposure.contributions).toEqual([]);
    // Q obtiene exposición alta por su vínculo con R (conducta propia 85), pero su propia conducta sigue en 0.
    expect(qWithQr.ownConduct.score).toBe(0);
    expect(qWithQr.networkExposure.score).toBe(40);
    expect(qWithQr.networkExposure.band).toBe("medium");

    // P solo ve Q.ownConduct.score = 0: no cambia al añadir el vínculo Q–R.
    expect(profileFor(withQrResult, "per_p")).toEqual(profileFor(baseResult, "per_p"));
    expect(profileFor(withQrResult, "per_p").networkExposure).toEqual({
      score: 0,
      band: "none",
      contributions: [],
    });
  });

  it("7. relación con organización: no genera exposición para el extremo persona", () => {
    const result = scoreDataset(
      makeBundle({
        persons: [makePerson("per_p")],
        organizations: [makeOrganization("org_uno")],
        relationships: [
          makeRelationship({
            id: "rel_org",
            fromId: "org_uno",
            toId: "per_p",
            type: "director",
            status: "active",
            sourceIds: ["src_a"],
          }),
        ],
      }),
    );

    const profile = profileFor(result, "per_p");
    expect(profile.ownConduct.score).toBe(0);
    expect(profile.networkExposure).toEqual({ score: 0, band: "none", contributions: [] });
    expect(Object.keys(result.profiles)).toEqual(["per_p"]);
  });

  it("8. relación con fuente C: no genera exposición", () => {
    const result = scoreDataset(
      makeBundle({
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
            id: "rel_c",
            fromId: "per_p",
            toId: "per_q",
            type: "spouse",
            status: "active",
            sourceIds: ["src_c"],
          }),
        ],
      }),
    );

    expect(profileFor(result, "per_p").networkExposure).toEqual({
      score: 0,
      band: "none",
      contributions: [],
    });
    expect(profileFor(result, "per_q").networkExposure).toEqual({
      score: 0,
      band: "none",
      contributions: [],
    });
  });

  it("9. relación ended o disputed: factor 0.50", () => {
    const pIds = ["per_activa", "per_terminada", "per_disputada"];
    const statuses = ["active", "ended", "disputed"] as const;
    const result = scoreDataset(
      makeBundle({
        persons: [...pIds.map((id) => makePerson(id)), makePerson("per_q")],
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
        relationships: pIds.map((personId, index) =>
          makeRelationship({
            id: `rel_${statuses[index]}`,
            fromId: personId,
            toId: "per_q",
            type: "spouse",
            status: statuses[index],
            sourceIds: ["src_a"],
          }),
        ),
      }),
    );

    expect(profileFor(result, "per_q").ownConduct.score).toBe(40);

    const expected = [
      { id: "per_activa", statusFactor: 1, weight: 0.32, score: 32, band: "medium" },
      { id: "per_terminada", statusFactor: 0.5, weight: 0.16, score: 16, band: "low" },
      { id: "per_disputada", statusFactor: 0.5, weight: 0.16, score: 16, band: "low" },
    ] as const;

    for (const { id, statusFactor, weight, score, band } of expected) {
      const exposure = profileFor(result, id).networkExposure;
      expect(exposure.score).toBe(score);
      expect(exposure.band).toBe(band);
      expect(exposure.contributions).toHaveLength(1);
      expect(exposure.contributions[0]?.factors.relationshipStatus).toBe(statusFactor);
      expect(exposure.contributions[0]?.weight).toBe(weight);
    }
  });

  it("10. score siempre es entero 0–100 y las bandas siguen los umbrales exactos", () => {
    const persons = ["per_a", "per_b", "per_c"].map((id) => makePerson(id));
    const result = scoreDataset(
      makeBundle({
        persons,
        cases: [
          makeCase({
            id: "ACO-XX-2026-0001",
            severity: 4,
            involvements: [
              makeInvolvement({
                personId: "per_a",
                status: "final_sanction",
                statusDate: AS_OF,
                sourceIds: ["src_a"],
              }),
              makeInvolvement({
                personId: "per_b",
                status: "investigation",
                statusDate: AS_OF,
                sourceIds: ["src_a"],
              }),
            ],
          }),
        ],
        relationships: [
          makeRelationship({
            id: "rel_ab",
            fromId: "per_a",
            toId: "per_b",
            type: "spouse",
            status: "active",
            sourceIds: ["src_a"],
          }),
        ],
      }),
    );

    for (const profile of Object.values(result.profiles)) {
      expect(Number.isInteger(profile.ownConduct.score)).toBe(true);
      expect(profile.ownConduct.score).toBeGreaterThanOrEqual(0);
      expect(profile.ownConduct.score).toBeLessThanOrEqual(100);
      expect(profile.ownConduct.band).toBe(ownBandForScore(profile.ownConduct.score));
      expect(Number.isInteger(profile.networkExposure.score)).toBe(true);
      expect(profile.networkExposure.score).toBeGreaterThanOrEqual(0);
      expect(profile.networkExposure.score).toBeLessThanOrEqual(100);
      expect(profile.networkExposure.band).toBe(
        exposureBandForScore(profile.networkExposure.score),
      );
    }
  });

  it("11. mismo bundle produce resultados profundamente iguales, con orden estable, sin mutarlo", () => {
    const bundle = makeBundle({
      persons: [makePerson("per_charlie"), makePerson("per_alpha"), makePerson("per_bravo")],
      cases: [
        makeCase({
          id: "ACO-XX-2026-0002",
          involvements: [
            makeInvolvement({
              personId: "per_charlie",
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
              personId: "per_charlie",
              status: "trial",
              statusDate: AS_OF,
              sourceIds: ["src_a"],
            }),
            makeInvolvement({
              personId: "per_alpha",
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
          fromId: "per_bravo",
          toId: "per_alpha",
          type: "spouse",
          status: "active",
          sourceIds: ["src_a"],
        }),
        makeRelationship({
          id: "rel_a",
          fromId: "per_alpha",
          toId: "per_charlie",
          type: "business_partner",
          status: "active",
          sourceIds: ["src_a"],
        }),
      ],
    });
    const snapshot = JSON.stringify(bundle);

    const first = scoreDataset(bundle);
    const second = scoreDataset(bundle);

    expect(second).toEqual(first);
    expect(JSON.stringify(second)).toBe(JSON.stringify(first));
    expect(Object.keys(first.profiles)).toEqual(["per_alpha", "per_bravo", "per_charlie"]);
    expect(JSON.stringify(bundle)).toBe(snapshot);
  });

  it("12. los pesos de conducta propia nunca superan 0.85 ni los de exposición 0.40", () => {
    const result = scoreDataset(
      makeBundle({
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
            id: "rel_pq",
            fromId: "per_p",
            toId: "per_q",
            type: "spouse",
            status: "active",
            sourceIds: ["src_a"],
          }),
        ],
      }),
    );

    const q = profileFor(result, "per_q");
    expect(q.ownConduct.contributions).toHaveLength(1);
    expect(q.ownConduct.contributions[0]?.weight).toBe(0.85);
    for (const contribution of q.ownConduct.contributions) {
      expect(contribution.weight).toBeLessThanOrEqual(0.85);
    }

    const p = profileFor(result, "per_p");
    expect(p.networkExposure.contributions).toHaveLength(1);
    expect(p.networkExposure.contributions[0]?.weight).toBe(0.4);
    for (const contribution of p.networkExposure.contributions) {
      expect(contribution.weight).toBeLessThanOrEqual(0.4);
    }
  });
});
