// Source: Seeking Alpha Advisors research session on Gemini, 12 Nov to 11 Dec 2026
// https://share.gemini.google/0E8uXU1oRPnW (retrieved 2026-12-11 23:33 UTC)
// Figures are as stated in that session and were not re-checked against filings when this file was published.
// One fix applied: a bare property assignment (cm_ref) in section 5 was removed so the script runs.

// ============================================================================
// nvidia-capital-graph.cypher
// Unified Neo4j 5+ Knowledge Graph: AI Silicon, Wall Street SPVs, IPOs,
// Private Equity / Warrants, Rack-Scale Rivals & Distressed Buyers
// Compatible with Neo4j AuraDB (Free / Pro / Enterprise) via cypher-shell
// ============================================================================

// 1. UNIQUENESS CONSTRAINT
CREATE CONSTRAINT entity_id_unique IF NOT EXISTS
FOR (e:Entity) REQUIRE e.id IS UNIQUE;

// 2. WALL STREET INVESTMENT BANKS & PRIVATE CREDIT GIANTS (7 FIRMS)
UNWIND [
  {id: 'GS',  kind: 'Bank',          name: 'Goldman Sachs',     spacex_ipo_fee_m: 100.0, role_summary: 'Co-lead SpaceX & ANT IPOs; sole structuring agent on $40B SpaceX GPU lease'},
  {id: 'MS',  kind: 'Bank',          name: 'Morgan Stanley',    spacex_ipo_fee_m: 100.0, role_summary: 'Co-lead SpaceX & ANT IPOs; $63B SPV arranger; $35B Big Sky advisor'},
  {id: 'JPM', kind: 'Bank',          name: 'J.P. Morgan',       spacex_ipo_fee_m: 35.0,  role_summary: 'Co-underwriter both IPOs; $15B ANT revolver & $8.5B CoreWeave IG lead'},
  {id: 'BAC', kind: 'Bank',          name: 'Bank of America',   spacex_ipo_fee_m: 35.0,  role_summary: 'Co-underwriter both IPOs; $43.5B 1st-lien arranger on $63B ANT SPV'},
  {id: 'C',   kind: 'Bank',          name: 'Citigroup',         spacex_ipo_fee_m: 35.0,  role_summary: 'Co-underwriter both IPOs; $43.5B 1st-lien arranger & $15B ANT line'},
  {id: 'APO', kind: 'PrivateCredit', name: 'Apollo / Atlas SP', spacex_ipo_fee_m: 0.0,   role_summary: 'Leads $40B SpaceX Rubin lease via Atlas SP & co-leads $35B Big Sky SPV'},
  {id: 'BX',  kind: 'PrivateCredit', name: 'Blackstone',        spacex_ipo_fee_m: 0.0,   role_summary: '$19.5B junior on $63B SPV; co-leads $35B Big Sky; $2.3B CoreWeave loan'}
] AS f
MERGE (w:Entity:WallStreet {id: f.id})
SET w.name = f.name, w.firm_type = f.kind, w.spacex_ipo_fee_m = f.spacex_ipo_fee_m, w.role_summary = f.role_summary;

// 3. AI ISSUERS & HYPERSCALE BUYERS
UNWIND [
  {id: 'SPCX',   name: 'SpaceX',         ticker: 'SPCX', ipo_size_b: 86.20, compute_obligations_b: 47.3},
  {id: 'ANT',    name: 'Anthropic',      ticker: 'ANT',  ipo_size_b: 64.35, compute_obligations_b: 895.4},
  {id: 'OPENAI', name: 'OpenAI',         ticker: 'PRIV', ipo_size_b: 0.0,   compute_obligations_b: 250.0, series_g_round_b: 122.0},
  {id: 'META',   name: 'Meta Platforms', ticker: 'META', ipo_size_b: 0.0,   compute_obligations_b: 145.0, oct_share_sale_b: 25.0},
  {id: 'CRWV',   name: 'CoreWeave',      ticker: 'CRWV', ipo_size_b: 1.50,  compute_obligations_b: 38.0}
] AS i
MERGE (iss:Entity:Issuer {id: i.id})
SET iss += i;

// 4. CHIPMAKERS & COMPETITORS
UNWIND [
  {id: 'NVDA',   name: 'NVIDIA',   chip_gen: 'Vera Rubin / Blackwell', backstop_cap_b: 233.5, portfolio_total_b: 99.0, committed_capital_b: 25.0, long_term_debt_b: 32.37},
  {id: 'AVGO',   name: 'Broadcom', chip_gen: 'Custom AI XPU / TPU',    backstop_cap_b: 72.5,  ant_convertible_loan_b: 42.0, cds_spread_bps: 186},
  {id: 'AMD',    name: 'AMD',      chip_gen: 'Instinct MI450',         backstop_cap_b: 0.0,   penny_warrants_m: 320.0, q3_warrant_charge_b: 1.097},
  {id: 'HUAWEI', name: 'Huawei',   chip_gen: 'Ascend 910C (SMIC 7nm)', backstop_cap_b: 0.0,   china_share_h1_2026_pct: 28.0}
] AS c
MERGE (ch:Entity:Chipmaker {id: c.id})
SET ch += c;

// 5. RACK-SCALE ARCHITECTURES
MERGE (cm:Entity:RackSystem {id: 'CM384'})
SET cm.name = 'Huawei CloudMatrix 384', cm.chips = 384, cm.bf16_pflops = 300.0,
    cm.hbm_tb = 49.0, cm.power_kw = 500.0, cm.interconnect = 'All-Optical 6,912 LPO Mesh', cm.fp8_support = false;

MERGE (nvl:Entity:RackSystem {id: 'NVL72'})
SET nvl.name = 'NVIDIA GB200 NVL72', nvl.chips = 72, nvl.bf16_pflops = 180.0,
    nvl.hbm_tb = 13.8, nvl.power_kw = 145.0, nvl.interconnect = 'NVLink 5 Copper Backplane', nvl.fp8_support = true;

// 6. GPU SPVs, STRUCTURED CREDIT VEHICLES & GUARANTEED CAMPUSES
UNWIND [
  {id: 'SPV_AVGO_63B',  name: 'Anthropic-Broadcom $63B SPV',  size_usd_b: 63.0,  rating: 'IG 1st-Lien / Unrated Sub', residual_guaranteed: true,  asset_mix: 'Custom TPU'},
  {id: 'SPV_BIGSKY_35B',name: 'Big Sky $35B Anthropic SPV',   size_usd_b: 35.0,  rating: '5.75% Sr / 8.5% Sub',       residual_guaranteed: true,  asset_mix: 'Custom TPU'},
  {id: 'SPV_ATLAS_40B', name: 'Atlas SP $40B SpaceX Lease',   size_usd_b: 40.0,  rating: 'Baa1 / BBB+ / BBB',         residual_guaranteed: false, asset_mix: 'Fungible Rubin GPU'},
  {id: 'FAC_ANT_15B',   name: 'Anthropic $15B Pre-IPO Line',  size_usd_b: 15.0,  rating: 'Senior Revolver',           residual_guaranteed: false, asset_mix: 'Corporate Liquidity'},
  {id: 'FAC_CRWV_8_5B', name: 'CoreWeave $8.5B Senior GPU',   size_usd_b: 8.5,   rating: 'Ba2 / BB+ / IG Tranche',    residual_guaranteed: true,  asset_mix: 'Fungible GPU + Rack'},
  {id: 'FAC_CRWV_2_3B', name: 'CoreWeave $2.3B Private Loan', size_usd_b: 2.3,   rating: 'Private Direct Credit',     residual_guaranteed: false, asset_mix: 'Fungible GPU + Rack'},
  {id: 'FAC_NVDA_500B', name: 'NVIDIA $500B Credit Platform', size_usd_b: 500.0, rating: 'Syndicated 25% NVDA Floor', residual_guaranteed: true,  asset_mix: 'Global Neocloud GPUs'},
  {id: 'SB_ENERGY_OH',  name: 'SB Energy Ohio AI Campus',     size_usd_b: 105.0, rating: '20-Yr NVDA Lease Backstop', residual_guaranteed: true,  asset_mix: '8 GW Power Shell'}
] AS s
MERGE (spv:Entity:SPV {id: s.id})
SET spv += s;

// 7. NVIDIA PRIVATE EQUITY, M&A, LICENSING & STRATEGIC WARRANT PARTNERS
UNWIND [
  {id: 'GROQ',         name: 'Groq',                       deal_type: 'IP_LICENSE',      nvda_outflow_b: 20.0,  note: 'Non-exclusive inference license + key staff hires'},
  {id: 'HUGGING_FACE', name: 'Hugging Face',               deal_type: 'ACQUISITION',     nvda_outflow_b: 12.93, note: 'Sept 2026 full open-source AI hub acquisition'},
  {id: 'POOLSIDE',     name: 'Poolside',                   deal_type: 'EQUITY_LICENSE',  nvda_outflow_b: 7.0,   note: '$1B equity ($12B pre) + $6B Model Factory license'},
  {id: 'CRUSOE_MIST',  name: 'Crusoe & Mistral AI',        deal_type: 'PRIVATE_EQUITY',  nvda_outflow_b: 0.9,   note: 'Sept 2026 Series F ($3.9B) & Series D ($3.5B) stakes'},
  {id: 'CORNING_OPT',  name: 'Corning, Lumentum & Coherent',deal_type: 'WARRANT_OPTICAL', nvda_outflow_b: 7.2,   note: '$500M GLW prefunded + 15M @ $180 OTM warrants; $2B LITE conv pref; $2B COHR'},
  {id: 'INTEL_NOKIA',  name: 'Intel & Nokia Alliance',     deal_type: 'PUBLIC_STRATEGIC',nvda_outflow_b: 6.0,   note: '$5B INTC @ $23.28/sh (214.78M sh) + $1B NOK @ $6.01/sh'}
] AS tgt
MERGE (t:Entity:StrategicTarget {id: tgt.id})
SET t += tgt;

// 8. END-INVESTOR POOLS & DISTRESSED "PHOENIX" BUYERS
UNWIND [
  {id: 'BLK_KKR',   name: 'BlackRock & KKR Anchor Accounts',              pool_type: 'Institutional Anchor Credit'},
  {id: 'PUBLIC_IG', name: 'Public IPO Equity & IG Bond / Annuity Buyers', pool_type: 'Retail Equity & Syndicated IG Debt'}
] AS p
MERGE (pool:Entity:InvestorPool {id: p.id})
SET pool += p;

UNWIND [
  {id: 'GOOGL_CASH', name: 'Alphabet Inc.',                     dry_powder_b: 265.1, max_deploy_pct: 0.12, target_asset: 'Fungible GPU + Cloud',           hurdle_irr: 0.18},
  {id: 'MGX_SWF',    name: 'MGX & Gulf Sovereign Syndicate',    dry_powder_b: 100.0, max_deploy_pct: 0.35, target_asset: 'Turnkey GPU + GW Power',         hurdle_irr: 0.11},
  {id: 'BRK_INFRA',  name: 'Berkshire Hathaway (Energy/Cash)',  dry_powder_b: 356.9, max_deploy_pct: 0.08, target_asset: 'Power Shell & Grid Only',        hurdle_irr: 0.12},
  {id: 'INSIDER_GP', name: 'Insider Phoenix GP + Sovereign LP', dry_powder_b: 20.0,  max_deploy_pct: 0.75, target_asset: 'Fungible NVIDIA Rubin/Blackwell', hurdle_irr: 0.25, gp_cash_b: 2.0}
] AS db
MERGE (b:Entity:DistressedBuyer {id: db.id})
SET b += db;

// 9. IPO UNDERWRITING MANDATES
UNWIND [
  {bank: 'GS',  iss: 'SPCX', tier: 'Co-Lead Bookrunner', deal_b: 86.20, est_fee_m: 100.0},
  {bank: 'MS',  iss: 'SPCX', tier: 'Co-Lead Bookrunner', deal_b: 86.20, est_fee_m: 100.0},
  {bank: 'JPM', iss: 'SPCX', tier: 'Co-Underwriter',     deal_b: 86.20, est_fee_m: 35.0},
  {bank: 'BAC', iss: 'SPCX', tier: 'Co-Underwriter',     deal_b: 86.20, est_fee_m: 35.0},
  {bank: 'C',   iss: 'SPCX', tier: 'Co-Underwriter',     deal_b: 86.20, est_fee_m: 35.0},
  {bank: 'GS',  iss: 'ANT',  tier: 'Co-Lead Bookrunner', deal_b: 64.35, est_fee_m: 79.0},
  {bank: 'MS',  iss: 'ANT',  tier: 'Co-Lead Bookrunner', deal_b: 64.35, est_fee_m: 79.0},
  {bank: 'JPM', iss: 'ANT',  tier: 'Co-Underwriter',     deal_b: 64.35, est_fee_m: 25.0},
  {bank: 'BAC', iss: 'ANT',  tier: 'Co-Underwriter',     deal_b: 64.35, est_fee_m: 25.0},
  {bank: 'C',   iss: 'ANT',  tier: 'Co-Underwriter',     deal_b: 64.35, est_fee_m: 25.0}
] AS u
MATCH (w:WallStreet {id: u.bank}), (i:Issuer {id: u.iss})
MERGE (w)-[r:UNDERWRITES_IPO]->(i)
SET r.tier = u.tier, r.deal_size_b = u.deal_b, r.est_fee_m = u.est_fee_m;

// 10. SPV DEBT ORIGINATION & TRANCHING
UNWIND [
  {firm: 'MS',  spv: 'SPV_AVGO_63B',  seniority: '1st-Lien Senior', amount_b: 14.5, pricing: 'IG Bank Spread'},
  {firm: 'BAC', spv: 'SPV_AVGO_63B',  seniority: '1st-Lien Senior', amount_b: 14.5, pricing: 'IG Bank Spread'},
  {firm: 'C',   spv: 'SPV_AVGO_63B',  seniority: '1st-Lien Senior', amount_b: 14.5, pricing: 'IG Bank Spread'},
  {firm: 'BX',  spv: 'SPV_AVGO_63B',  seniority: 'Junior Sub',      amount_b: 19.5, pricing: '~8.5% Subordinated'},
  {firm: 'APO', spv: 'SPV_BIGSKY_35B',seniority: 'Co-Lead Sr/Sub',  amount_b: 17.5, pricing: '5.75% Sr / 8.5% Sub'},
  {firm: 'BX',  spv: 'SPV_BIGSKY_35B',seniority: 'Co-Lead Sr/Sub',  amount_b: 17.5, pricing: '5.75% Sr / 8.5% Sub'},
  {firm: 'GS',  spv: 'SPV_ATLAS_40B', seniority: 'Senior Secured',  amount_b: 8.3,  pricing: 'Syndicated $500M Blocks'},
  {firm: 'APO', spv: 'SPV_ATLAS_40B', seniority: 'Master Lease IG', amount_b: 31.7, pricing: '5-Yr Hell-or-High-Water'},
  {firm: 'GS',  spv: 'FAC_ANT_15B',   seniority: 'Senior Revolver', amount_b: 3.75, pricing: 'Pre-IPO Liquidity Line'},
  {firm: 'MS',  spv: 'FAC_ANT_15B',   seniority: 'Senior Revolver', amount_b: 3.75, pricing: 'Pre-IPO Liquidity Line'},
  {firm: 'JPM', spv: 'FAC_ANT_15B',   seniority: 'Senior Revolver', amount_b: 3.75, pricing: 'Pre-IPO Liquidity Line'},
  {firm: 'C',   spv: 'FAC_ANT_15B',   seniority: 'Senior Revolver', amount_b: 3.75, pricing: 'Pre-IPO Liquidity Line'},
  {firm: 'JPM', spv: 'FAC_CRWV_8_5B', seniority: 'Senior GPU Loan', amount_b: 4.25, pricing: 'SOFR + 5.50%'},
  {firm: 'MS',  spv: 'FAC_CRWV_8_5B', seniority: 'Senior GPU Loan', amount_b: 4.25, pricing: 'SOFR + 5.50%'},
  {firm: 'BX',  spv: 'FAC_CRWV_2_3B', seniority: 'Direct GPU Loan', amount_b: 2.3,  pricing: 'Private Credit Yield'},
  {firm: 'GS',  spv: 'FAC_NVDA_500B', seniority: 'Platform Lender', amount_b: 83.3, pricing: 'Up to 25% NVDA Floor'},
  {firm: 'APO', spv: 'FAC_NVDA_500B', seniority: 'Platform Lender', amount_b: 83.3, pricing: 'Up to 25% NVDA Floor'},
  {firm: 'BX',  spv: 'FAC_NVDA_500B', seniority: 'Platform Lender', amount_b: 83.3, pricing: 'Up to 25% NVDA Floor'}
] AS d
MATCH (w:WallStreet {id: d.firm}), (s:SPV {id: d.spv})
MERGE (w)-[r:ARRANGES_DEBT {seniority: d.seniority}]->(s)
SET r.amount_usd_b = d.amount_b, r.pricing = d.pricing;

// 11. CHIP PROCUREMENT, COMPUTE LEASES & VENDOR RESIDUAL GUARANTEES
UNWIND [
  {spv: 'SPV_AVGO_63B',  chip: 'AVGO', iss: 'ANT',    guar_b: 43.5,  clause: 'Non-cancelable TPU lease; 100% 1st-lien Broadcom guarantee'},
  {spv: 'SPV_BIGSKY_35B',chip: 'AVGO', iss: 'ANT',    guar_b: 29.0,  clause: 'TPU lease; up to $29B Broadcom residual backstop'},
  {spv: 'SPV_ATLAS_40B', chip: 'NVDA', iss: 'SPCX',   guar_b: 0.0,   clause: '$47.3B Rubin pods; 5-yr unconditional rent; 0% Year-5 floor'},
  {spv: 'FAC_CRWV_8_5B', chip: 'NVDA', iss: 'CRWV',   guar_b: 2.1,   clause: 'Up to 25% NVIDIA GPU residual value guarantee'},
  {spv: 'FAC_CRWV_2_3B', chip: 'NVDA', iss: 'CRWV',   guar_b: 0.0,   clause: 'Contract-backed GPU collateral'},
  {spv: 'FAC_NVDA_500B', chip: 'NVDA', iss: 'CRWV',   guar_b: 125.0, clause: 'Up to 25% NVIDIA guarantee across 6-lender framework'},
  {spv: 'FAC_ANT_15B',   chip: 'NVDA', iss: 'ANT',    guar_b: 0.0,   clause: 'Corporate revolver cushioned by $64.35B IPO equity'},
  {spv: 'SB_ENERGY_OH',  chip: 'NVDA', iss: 'OPENAI', guar_b: 105.0, clause: '20-yr lease up to 8 GW starting 2028; 100% NVDA rent guarantee'}
] AS x
MATCH (s:SPV {id: x.spv}), (c:Chipmaker {id: x.chip}), (i:Issuer {id: x.iss})
MERGE (s)-[:BUYS_SILICON_FROM]->(c)
MERGE (s)-[l:LEASES_TO]->(i) SET l.clause = x.clause
FOREACH (_ IN CASE WHEN x.guar_b > 0 THEN [1] ELSE [] END |
  MERGE (c)-[g:BACKSTOPS_RESIDUAL]->(s) SET g.amount_usd_b = x.guar_b
);

// 12. ANCHORS, SYNDICATION OFFLOADS, EQUITY STAKES & PENNY WARRANTS
MATCH (blk:InvestorPool {id: 'BLK_KKR'}), (atlas:SPV {id: 'SPV_ATLAS_40B'})
MERGE (blk)-[:ANCHORS_FINANCING {note: 'Anchor credit alongside GSAM'}]->(atlas);

UNWIND [
  {firm: 'GS',  channel: 'Syndicates $40B SpaceX lease ($500M blocks) + $150.55B IPOs', amount_b: 75.0},
  {firm: 'MS',  channel: 'Distributes SpaceX & ANT IPO equity cushioning senior SPV debt', amount_b: 75.0},
  {firm: 'APO', channel: 'Places IG Atlas SP & Big Sky chip bonds into bond/annuity pools', amount_b: 31.7}
] AS o
MATCH (w:WallStreet {id: o.firm}), (pub:InvestorPool {id: 'PUBLIC_IG'})
MERGE (w)-[r:OFFLOADS_RISK_TO]->(pub)
SET r.channel = o.channel, r.amount_usd_b = o.amount_b;

MATCH (nvda:Chipmaker {id: 'NVDA'})
MATCH (t:StrategicTarget)
MERGE (nvda)-[inv:INVESTS_OR_ACQUIRES {structure: t.deal_type}]->(t)
SET inv.outflow_usd_b = t.nvda_outflow_b;

UNWIND [
  {src: 'NVDA', dst: 'OPENAI', stake_b: 30.0, note: 'Series G cash equity'},
  {src: 'NVDA', dst: 'ANT',    stake_b: 10.0, note: 'Series G + IPO pledge'},
  {src: 'NVDA', dst: 'SPCX',   stake_b: 17.18,note: '122.8M shares via $10B xAI conversion (Nov 12 mark)'},
  {src: 'NVDA', dst: 'META',   stake_b: 3.0,  note: 'Oct 27 2026 share sale cornerstone'},
  {src: 'NVDA', dst: 'CRWV',   stake_b: 2.0,  note: 'Common equity @ $87.20/sh'},
  {src: 'AMD',  dst: 'META',   stake_b: 1.0,  note: 'Oct 27 2026 share sale cornerstone'},
  {src: 'AMD',  dst: 'ANT',    stake_b: 5.0,  note: 'Stock pledge paired with $20B+ compute target'}
] AS eq
MATCH (c:Chipmaker {id: eq.src}), (i:Issuer {id: eq.dst})
MERGE (c)-[h:HOLDS_EQUITY_STAKE]->(i)
SET h.value_usd_b = eq.stake_b, h.note = eq.note;

MATCH (avgo:Chipmaker {id: 'AVGO'}), (ant:Issuer {id: 'ANT'})
MERGE (avgo)-[:EXTENDS_CONVERTIBLE_LOAN {amount_usd_b: 42.0, lease_lock_b: 161.2, cancelable: false}]->(ant);

UNWIND [
  {dst: 'OPENAI', shares_m: 160.0, strike: 0.01, cap_gw: 6.0, expiry: '2030-10-05', top_hurdle_usd: 600.0},
  {dst: 'META',   shares_m: 160.0, strike: 0.01, cap_gw: 6.0, expiry: '2031-02-23', top_hurdle_usd: 600.0}
] AS w
MATCH (amd:Chipmaker {id: 'AMD'}), (buyer:Issuer {id: w.dst})
MERGE (amd)-[pw:ISSUES_PENNY_WARRANT]->(buyer)
SET pw += w
MERGE (buyer)-[:COMMITS_GPU_ORDERS {target_gw: w.cap_gw, fixed_penalty: false}]->(amd);

// 13. HUAWEI OPTICAL RACK COMPETITION
MATCH (hw:Chipmaker {id: 'HUAWEI'}), (cm:RackSystem {id: 'CM384'}),
      (nvda:Chipmaker {id: 'NVDA'}), (nvl:RackSystem {id: 'NVL72'})
MERGE (hw)-[:BUILDS_SYSTEM]->(cm)
MERGE (nvda)-[:BUILDS_SYSTEM]->(nvl)
MERGE (cm)-[:COMPETES_AT_RACK_SCALE {compute_ratio: 1.67, hbm_ratio: 3.55, power_per_flop_penalty: 2.3}]->(nvl);

MATCH (cm:RackSystem {id: 'CM384'}), (s:SPV)
WHERE s.id IN ['SB_ENERGY_OH', 'FAC_NVDA_500B', 'SPV_ATLAS_40B']
MERGE (cm)-[:PRESSURES_UTILIZATION_OF {vector: 'China domestic substitution & low-cost open-weight inference'}]->(s);
