// Source: Seeking Alpha Advisors research session on Gemini, 12 Nov to 11 Dec 2026
// https://share.gemini.google/0E8uXU1oRPnW (retrieved 2026-12-11 23:33 UTC)
// Run after nvidia-capital-graph.cypher. Not executed or re-checked when this file was published.

// ============================================================================
// nvidia-capital-graph-audits.cypher
// Investigative Double-Dip Audits, Pure-Cypher Contagion PageRank (AuraDB Free Safe),
// and Section 363 Tranche Waterfall + Distressed Phoenix Auction Sweep
// ============================================================================

// AUDIT A: Fee-vs-Risk Double-Dip Detector
MATCH (w:WallStreet)-[u:UNDERWRITES_IPO]->(i:Issuer)<-[:LEASES_TO]-(s:SPV)<-[d:ARRANGES_DEBT]-(w)
OPTIONAL MATCH (c:Chipmaker)-[g:BACKSTOPS_RESIDUAL]->(s)
RETURN w.name AS bank, i.name AS issuer, u.est_fee_m AS ipo_fee_m,
       s.name AS spv, d.seniority AS tranche, d.amount_usd_b AS bank_tranche_b,
       coalesce(g.amount_usd_b, 0.0) AS vendor_shield_b
ORDER BY d.amount_usd_b DESC;

// AUDIT B: Terminal Unhedged Residual Exposure by SPV
MATCH (s:SPV)-[:LEASES_TO]->(i:Issuer)
OPTIONAL MATCH (c:Chipmaker)-[g:BACKSTOPS_RESIDUAL]->(s)
WITH s, i, coalesce(sum(g.amount_usd_b), 0.0) AS vendor_backstop_b, collect(c.name) AS guarantors
RETURN s.name AS spv, i.name AS lessee, s.size_usd_b AS total_spv_b,
       vendor_backstop_b, round(s.size_usd_b - vendor_backstop_b, 2) AS unhedged_risk_b, guarantors
ORDER BY unhedged_risk_b DESC;

// AUDIT C: Pure-Cypher 8-Iteration Weighted Contagion PageRank (Works on AuraDB Free without GDS)
// Reverses loss propagation edges: Issuer -> SPV -> Chipmaker / WallStreet -> InvestorPool
MATCH (e:Entity) SET e._pr = 1.0, e._next_pr = 0.15;

UNWIND range(1, 8) AS iter
CALL {
  MATCH (e:Entity) SET e._next_pr = 0.15
  WITH count(*) AS _reset
  MATCH (src:Entity)
  CALL {
    WITH src
    OPTIONAL MATCH (src)<-[:LEASES_TO]-(s1:SPV)
    WITH src, collect({dst: s1, w: coalesce(s1.size_usd_b, 0.0)}) AS p1
    OPTIONAL MATCH (src)<-[g:BACKSTOPS_RESIDUAL]-(c1:Chipmaker)
    WITH src, p1 + collect({dst: c1, w: coalesce(g.amount_usd_b, 0.0)}) AS p2
    OPTIONAL MATCH (src)<-[d:ARRANGES_DEBT]-(w1:WallStreet)
    WITH src, p2 + collect({dst: w1, w: coalesce(d.amount_usd_b, 0.0)}) AS p3
    OPTIONAL MATCH (src)-[o:OFFLOADS_RISK_TO]->(ip:InvestorPool)
    WITH src, [x IN (p3 + collect({dst: ip, w: coalesce(o.amount_usd_b, 0.0)})) WHERE x.dst IS NOT NULL AND x.w > 0] AS outs
    WITH src, outs, reduce(tot = 0.0, item IN outs | tot + item.w) AS total_w
    WHERE total_w > 0
    UNWIND outs AS edge
    WITH edge.dst AS target, sum(0.85 * src._pr * (edge.w / total_w)) AS delta
    SET target._next_pr = target._next_pr + delta
    RETURN count(*) AS updated
  }
  WITH count(*) AS _step
  MATCH (n:Entity) SET n._pr = n._next_pr
  RETURN count(*) AS done
}
WITH max(iter) AS completed_iters
MATCH (e:Entity)
WHERE NOT e:DistressedBuyer AND NOT e:RackSystem
RETURN e.id AS id, e.name AS entity, labels(e) AS roles, round(e._pr, 4) AS contagion_pagerank
ORDER BY contagion_pagerank DESC
LIMIT 12;

// Clean up temporary PageRank properties
MATCH (e:Entity) REMOVE e._pr, e._next_pr;

// AUDIT D: Section 363 Tranche Waterfall & Credit-Bid vs Cash Auction Simulation (25%, 40%, 75% Recovery)
UNWIND [0.75, 0.40, 0.25] AS rec_rate
MATCH (s:SPV)-[:LEASES_TO]->(i:Issuer)
WHERE s.id IN ['SPV_AVGO_63B', 'SPV_BIGSKY_35B', 'SPV_ATLAS_40B', 'FAC_CRWV_8_5B']
OPTIONAL MATCH (c:Chipmaker)-[g:BACKSTOPS_RESIDUAL]->(s)
OPTIONAL MATCH (w:WallStreet)-[d:ARRANGES_DEBT]->(s)
WITH rec_rate, s, c, coalesce(g.amount_usd_b, 0.0) AS guar_b,
     sum(CASE WHEN d.seniority CONTAINS 'Junior' THEN 0.0 ELSE coalesce(d.amount_usd_b, 0.0) END) AS senior_debt_b,
     sum(CASE WHEN d.seniority CONTAINS 'Junior' THEN coalesce(d.amount_usd_b, 0.0) ELSE 0.0 END) AS junior_debt_b
WITH rec_rate, s, c, guar_b, senior_debt_b, junior_debt_b, round(s.size_usd_b * rec_rate, 2) AS collateral_recovery_b
WITH rec_rate, s, c, guar_b, senior_debt_b, junior_debt_b, collateral_recovery_b,
     CASE WHEN collateral_recovery_b >= senior_debt_b THEN 0.0 ELSE round(senior_debt_b - collateral_recovery_b, 2) END AS raw_senior_shortfall_b,
     CASE WHEN collateral_recovery_b > senior_debt_b
          THEN round(junior_debt_b - (collateral_recovery_b - senior_debt_b), 2)
          ELSE junior_debt_b END AS junior_loss_b
WITH rec_rate, s, c, collateral_recovery_b, raw_senior_shortfall_b,
     CASE WHEN guar_b >= raw_senior_shortfall_b THEN raw_senior_shortfall_b ELSE guar_b END AS chipmaker_payout_b,
     CASE WHEN raw_senior_shortfall_b > guar_b THEN round(raw_senior_shortfall_b - guar_b, 2) ELSE 0.0 END AS unhedged_senior_or_bond_loss_b,
     CASE WHEN junior_loss_b < 0 THEN 0.0 ELSE junior_loss_b END AS net_junior_loss_b,
     CASE WHEN c.id = 'AVGO' AND guar_b >= 0.5 * s.size_usd_b THEN 'Broadcom 363(k) Credit-Bid Reclaim' ELSE 'Open Cash Auction (GOOGL / MGX / INSIDER_GP)' END AS auction_outcome
RETURN rec_rate AS recovery_rate, s.name AS spv, collateral_recovery_b,
       chipmaker_payout_b, net_junior_loss_b, unhedged_senior_or_bond_loss_b, auction_outcome
ORDER BY rec_rate DESC, s.size_usd_b DESC;
