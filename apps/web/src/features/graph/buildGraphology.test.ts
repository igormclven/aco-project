import { describe, expect, it } from "vitest";
import { createTestArtifacts, TEST_IDS } from "../../test/fixtures";
import { buildGraphologyGraph, NODE_KIND_CODE } from "./buildGraphology";
import {
  EDGE_DASH_PATTERN,
  FAMILY_COLORS,
  NODE_SIZE_RANGE,
  ORGANIZATION_COLORS,
  OWN_BAND_COLORS,
} from "./palette";

describe("construcción de graphology v2", () => {
  it("asigna forma, banda y código de tipo a personas y organizaciones", () => {
    const artifacts = createTestArtifacts();
    const graph = buildGraphologyGraph(artifacts.graph, artifacts.profiles.profiles);

    expect(graph.order).toBe(3);
    expect(graph.size).toBe(2);

    const ana = graph.getNodeAttributes(TEST_IDS.personAna);
    expect(ana.kind).toBe("person");
    expect(ana.kindCode).toBe(NODE_KIND_CODE.person);
    expect(ana.shape).toBe("circle");
    expect(ana.color).toBe(OWN_BAND_COLORS.low);
    expect(ana.ownBand).toBe("low");
    expect(ana.size).toBeGreaterThanOrEqual(NODE_SIZE_RANGE.min);
    expect(ana.size).toBeLessThanOrEqual(NODE_SIZE_RANGE.max);

    const org = graph.getNodeAttributes(TEST_IDS.organization);
    expect(org.kind).toBe("organization");
    expect(org.kindCode).toBe(NODE_KIND_CODE.organization);
    expect(org.shape).toBe("square");
    expect(org.color).toBe(ORGANIZATION_COLORS.stroke);
    expect(org.ownBand).toBeNull();

    const bruno = graph.getNodeAttributes(TEST_IDS.personBruno);
    expect(bruno.color).toBe(OWN_BAND_COLORS.none);
  });

  it("marca las aristas activas como continuas y las finalizadas/disputadas como discontinuas", () => {
    const artifacts = createTestArtifacts();
    artifacts.graph.edges[0].status = "ended";
    artifacts.graph.edges[1].status = "disputed";
    const graph = buildGraphologyGraph(artifacts.graph, artifacts.profiles.profiles);

    const ended = graph.getEdgeAttributes(TEST_IDS.relationshipAnaBruno);
    expect(ended.dashed).toBe(true);
    expect(ended.dashSize).toBe(EDGE_DASH_PATTERN.dashPx);
    expect(ended.gapSize).toBe(EDGE_DASH_PATTERN.gapPx);
    expect(ended.color).toBe(FAMILY_COLORS.business);

    const disputed = graph.getEdgeAttributes(TEST_IDS.relationshipBrunoOrg);
    expect(disputed.dashed).toBe(true);
    expect(disputed.dashSize).toBeGreaterThan(0);

    artifacts.graph.edges[0].status = "active";
    artifacts.graph.edges[1].status = "active";
    const activeGraph = buildGraphologyGraph(artifacts.graph, artifacts.profiles.profiles);
    const active = activeGraph.getEdgeAttributes(TEST_IDS.relationshipAnaBruno);
    expect(active.dashed).toBe(false);
    expect(active.dashSize).toBe(0);
    expect(active.gapSize).toBe(0);
  });
});
