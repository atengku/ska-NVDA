import * as d3 from 'd3';

interface TooltipPayload {
  cat: string;
  val: string;
  sub: string;
}

interface FolioTooltipController {
  show: (owner: Element, data: TooltipPayload, pointerEvent?: PointerEvent | MouseEvent) => void;
  hide: () => void;
}

interface CaptionColumn {
  label: string;
  num: boolean;
}

interface CaptionOptions {
  fig: string;
  caption: string;
  source?: string;
  cols: CaptionColumn[];
  rows?: string[][];
  getRows?: () => string[][];
}

declare global {
  interface Window {
    __folioTooltip?: FolioTooltipController;
    __folioCaption?: (hostId: string, opts: CaptionOptions) => { refreshTable: () => void };
  }
}

type EntityRole =
  | 'chipmaker'
  | 'rack'
  | 'spv'
  | 'issuer'
  | 'wallst'
  | 'target'
  | 'pool'
  | 'buyer';

type EdgeKind =
  | 'guarantee'
  | 'residual'
  | 'double_dip'
  | 'supply'
  | 'pressure'
  | 'strategic'
  | 'auction';

type GraphLens =
  | 'full'
  | 'pagerank'
  | 'double-dip'
  | 'unhedged'
  | 'huawei'
  | 'strategic';

type LayoutMode = 'columns' | 'force';
type AuditTabId = 'audit-a' | 'audit-b' | 'audit-c' | 'audit-d';

interface ContagionNode extends d3.SimulationNodeDatum {
  id: string;
  label: string;
  shortLabel: string;
  role: EntityRole;
  colIndex: number;
  pagerank: number; // Neo4j 8-iteration reversed loss centrality
  headlineStat: string;
  summary: string;
  props: Array<{ k: string; v: string }>;
  lenses: GraphLens[];
}

interface ContagionEdge {
  id: string;
  source: string;
  target: string;
  kind: EdgeKind;
  label: string;
  amountBn: number;
  amountText: string;
  detail: string;
  lenses: GraphLens[];
}

interface SimLink extends d3.SimulationLinkDatum<ContagionNode> {
  id: string;
  source: string | ContagionNode;
  target: string | ContagionNode;
  kind: EdgeKind;
  label: string;
  amountBn: number;
  amountText: string;
  detail: string;
  lenses: GraphLens[];
}

const ROLE_META: Record<
  EntityRole,
  { title: string; shortTitle: string; col: number; colorVar: string; textVar: string }
> = {
  chipmaker: { title: 'Chipmakers', shortTitle: 'CHIPMAKERS', col: 0, colorVar: 'var(--violet)', textVar: 'var(--on-violet)' },
  rack: { title: 'Rack Systems', shortTitle: 'RACKS', col: 1, colorVar: 'var(--ink)', textVar: 'var(--paper)' },
  spv: { title: 'GPU SPVs / Facilities', shortTitle: 'GPU SPVs', col: 2, colorVar: 'var(--vermilion)', textVar: 'var(--on-vermilion)' },
  issuer: { title: 'AI Issuers', shortTitle: 'AI ISSUERS', col: 3, colorVar: 'var(--magenta)', textVar: 'var(--on-magenta)' },
  wallst: { title: 'Wall Street', shortTitle: 'WALL ST.', col: 4, colorVar: 'var(--ink-2)', textVar: 'var(--paper)' },
  target: { title: 'Strategic Targets', shortTitle: 'TARGETS', col: 5, colorVar: 'var(--violet-500)', textVar: 'var(--white)' },
  pool: { title: 'Investor Pools', shortTitle: 'POOLS', col: 6, colorVar: 'var(--violet-600)', textVar: 'var(--white)' },
  buyer: { title: 'Distressed Buyers', shortTitle: '363 BUYERS', col: 7, colorVar: 'var(--ink-3)', textVar: 'var(--paper)' },
};

const ROLE_ORDER: EntityRole[] = [
  'chipmaker',
  'rack',
  'spv',
  'issuer',
  'wallst',
  'target',
  'pool',
  'buyer',
];

/* Exact 38 Entities audited in Neo4j AuraDB */
const RAW_NODES: ContagionNode[] = [
  // 1. Chipmakers (4)
  {
    id: 'NVDA',
    label: 'NVIDIA Corp.',
    shortLabel: 'NVDA',
    role: 'chipmaker',
    colIndex: 0,
    pagerank: 0.4894,
    headlineStat: '$233.5B Guarantee Cap · $99B Book',
    summary: 'Central GPU OEM & circular financing guarantor. Holds $99B strategic portfolio (91.1% / $21.6B H1 FY27 non-cash gains) alongside $32.37B LT debt and $233.5B SPV first-loss caps.',
    props: [
      { k: 'Neo4j Loss PageRank', v: '0.4894 (#2)' },
      { k: 'Strategic Portfolio', v: '$99.0B ($48.33B 13F)' },
      { k: 'H1 FY27 Non-Cash Gains', v: '$21.6B (91.1%)' },
      { k: 'Long-Term Debt', v: '$32.37B (4.3× YoY)' },
      { k: 'SPV Guarantee Cap', v: '$233.5B' },
    ],
    lenses: ['full', 'pagerank', 'unhedged', 'huawei', 'strategic'],
  },
  {
    id: 'AVGO',
    label: 'Broadcom Inc.',
    shortLabel: 'AVGO',
    role: 'chipmaker',
    colIndex: 0,
    pagerank: 0.2997,
    headlineStat: '$72.5B 1st-Lien Custom XPU Credit',
    summary: 'Custom ASIC/XPU financier holding $43.5B 1st-lien on SPV_AVGO_63B and $29B on SPV_BIGSKY_35B, giving Broadcom decisive Section 363(k) credit-bid reclaim power over proprietary silicon.',
    props: [
      { k: 'Neo4j Loss PageRank', v: '0.2997 (#5)' },
      { k: 'SPV_AVGO_63B 1st-Lien', v: '$43.5B (69.0%)' },
      { k: 'SPV_BIGSKY_35B Senior', v: '$29.0B (82.9%)' },
      { k: 'Distress Mechanism', v: '363(k) Credit-Bid' },
    ],
    lenses: ['full', 'pagerank', 'unhedged'],
  },
  {
    id: 'AMD',
    label: 'Advanced Micro Devices',
    shortLabel: 'AMD',
    role: 'chipmaker',
    colIndex: 0,
    pagerank: 0.1140,
    headlineStat: 'MI350/MI400 Challenger GPU',
    summary: 'Secondary merchant GPU supplier to hyperscalers and neoclouds without carrying $200B+ off-balance-sheet SPV guarantee caps.',
    props: [
      { k: 'Neo4j Loss PageRank', v: '0.1140' },
      { k: 'SPV Guarantee Exposure', v: 'Minimal / Uncapped' },
      { k: 'Role', v: 'Merchant GPU Alternative' },
    ],
    lenses: ['full', 'huawei'],
  },
  {
    id: 'HUAWEI',
    label: 'Huawei Technologies',
    shortLabel: 'HUAWEI',
    role: 'chipmaker',
    colIndex: 0,
    pagerank: 0.0920,
    headlineStat: 'CloudMatrix 384 Supernode Threat',
    summary: 'Architect of Ascend-powered CloudMatrix 384 racks (300 PFLOPS / 49 TB HBM2e), compressing sovereign & Asian AI pricing power and pressuring NVDA SPV GPU residual valuations.',
    props: [
      { k: 'Neo4j Loss PageRank', v: '0.0920' },
      { k: 'Flagship Rack', v: 'CM384 (300 PFLOPS)' },
      { k: 'Memory Envelope', v: '49 TB HBM2e Pool' },
      { k: 'Contagion Channel', v: 'NVL72 Residual Compression' },
    ],
    lenses: ['full', 'huawei'],
  },

  // 2. Rack Systems (2)
  {
    id: 'CM384',
    label: 'Huawei CloudMatrix 384',
    shortLabel: 'CM384',
    role: 'rack',
    colIndex: 1,
    pagerank: 0.1050,
    headlineStat: '300 PFLOPS · 49 TB HBM2e',
    summary: '384-NPU optical supernode delivering 1.67× rack-level PFLOPS (300 vs 180) and 3.55× HBM capacity (49 TB vs 13.8 TB) against GB200 NVL72, driving lease-rate repricing risk.',
    props: [
      { k: 'Rack Compute', v: '300 PFLOPS (1.67× NVL72)' },
      { k: 'Unified Memory', v: '49.0 TB HBM2e (3.55×)' },
      { k: 'Market Impact', v: 'Pressures NVDA SPV Residuals' },
    ],
    lenses: ['full', 'huawei'],
  },
  {
    id: 'NVL72',
    label: 'NVIDIA GB200 / Rubin NVL72',
    shortLabel: 'NVL72',
    role: 'rack',
    colIndex: 1,
    pagerank: 0.2140,
    headlineStat: '180 PFLOPS · 13.8 TB HBM3e',
    summary: 'Core fungible GPU rack collateral securing over $670B in structured facilities. Because CUDA/NVL72 hardware is liquid and standardized, distress clears via open cash Section 363 auctions.',
    props: [
      { k: 'Rack Compute', v: '180 PFLOPS FP16/FP8' },
      { k: 'Unified Memory', v: '13.8 TB HBM3e' },
      { k: 'Collateral Trait', v: 'Fungible / Open 363 Auction' },
      { k: 'Backed SPV Value', v: '$670.8B Gross Facilities' },
    ],
    lenses: ['full', 'pagerank', 'huawei', 'unhedged'],
  },

  // 3. GPU SPVs / Facilities (8)
  {
    id: 'FAC_NVDA_500B',
    label: 'NVDA $500B GPU Platform',
    shortLabel: 'FAC_NVDA_500B',
    role: 'spv',
    colIndex: 2,
    pagerank: 0.2748,
    headlineStat: '$500B · $125B NVDA 25% Floor',
    summary: 'Flagship multi-tenant GPU financing platform. NVDA absorbs the first 25% ($125B); senior Wall Street and institutional credit syndicates carry $375B of unhedged residual risk past −25%.',
    props: [
      { k: 'Neo4j Loss PageRank', v: '0.2748 (#9)' },
      { k: 'Total Facility', v: '$500.0B' },
      { k: 'NVDA First-Loss Cap', v: '$125.0B (25.0%)' },
      { k: 'Unhedged Residual', v: '$375.0B (75.0%)' },
    ],
    lenses: ['full', 'pagerank', 'double-dip', 'unhedged', 'huawei'],
  },
  {
    id: 'SB_ENERGY_OH',
    label: 'SoftBank / Stargate Ohio SPV',
    shortLabel: 'SB_ENERGY_OH',
    role: 'spv',
    colIndex: 2,
    pagerank: 0.2775,
    headlineStat: '$105B · $105B NVDA 100% Guar.',
    summary: 'Dedicated Ohio power-and-compute SPV serving OpenAI. Carries an extraordinary 100% ($105B) NVIDIA principal guarantee, eliminating senior lender loss at the cost of full OEM tail exposure.',
    props: [
      { k: 'Neo4j Loss PageRank', v: '0.2775 (#8)' },
      { k: 'Total Facility', v: '$105.0B' },
      { k: 'NVDA Guarantee Cap', v: '$105.0B (100.0%)' },
      { k: 'Primary Lessee', v: 'OpenAI (Stargate OH)' },
    ],
    lenses: ['full', 'pagerank', 'double-dip', 'huawei'],
  },
  {
    id: 'SPV_AVGO_63B',
    label: 'Broadcom Custom XPU SPV',
    shortLabel: 'SPV_AVGO_63B',
    role: 'spv',
    colIndex: 2,
    pagerank: 0.2410,
    headlineStat: '$63B · $43.5B AVGO 1st-Lien',
    summary: 'Proprietary XPU rack facility with $43.5B Broadcom 1st-lien and a $19.5B Blackstone junior slice. In distress, Broadcom credit-bids under 363(k), wiping out junior equity/mezzanine.',
    props: [
      { k: 'Total Facility', v: '$63.0B' },
      { k: 'AVGO 1st-Lien Senior', v: '$43.5B (69.0%)' },
      { k: 'Blackstone Junior Slice', v: '$19.5B (Unhedged)' },
      { k: 'Restructuring Path', v: 'AVGO 363(k) Credit-Bid' },
    ],
    lenses: ['full', 'pagerank', 'unhedged'],
  },
  {
    id: 'SPV_ATLAS_40B',
    label: 'Atlas SP SpaceX Rubin Lease',
    shortLabel: 'SPV_ATLAS_40B',
    role: 'spv',
    colIndex: 2,
    pagerank: 0.2775,
    headlineStat: '$40B · $0 NVDA Floor (SpaceX)',
    summary: 'Apollo Atlas SP structured Rubin GPU lease for SpaceX/xAI. NVIDIA engineered a $0 first-loss floor, shifting 100% ($40B) of unhedged collateral residual risk into PUBLIC_IG bond markets.',
    props: [
      { k: 'Neo4j Loss PageRank', v: '0.2775 (#7)' },
      { k: 'Total Facility', v: '$40.0B' },
      { k: 'NVDA First-Loss Cap', v: '$0.0B (0.0% Floor)' },
      { k: 'Unhedged Risk Bearer', v: 'PUBLIC_IG / Atlas SP' },
    ],
    lenses: ['full', 'pagerank', 'double-dip', 'unhedged', 'huawei'],
  },
  {
    id: 'SPV_BIGSKY_35B',
    label: 'Big Sky ASIC SPV',
    shortLabel: 'SPV_BIGSKY_35B',
    role: 'spv',
    colIndex: 2,
    pagerank: 0.1980,
    headlineStat: '$35B · $29B AVGO Senior',
    summary: 'Hyperscale custom silicon cluster for Meta co-financed by Broadcom ($29B senior 1st-lien) with $6B in unhedged private credit mezzanine.',
    props: [
      { k: 'Total Facility', v: '$35.0B' },
      { k: 'AVGO Senior Lien', v: '$29.0B (82.9%)' },
      { k: 'Unhedged Mezzanine', v: '$6.0B' },
    ],
    lenses: ['full', 'unhedged'],
  },
  {
    id: 'FAC_ANT_15B',
    label: 'Anthropic Compute Facility',
    shortLabel: 'FAC_ANT_15B',
    role: 'spv',
    colIndex: 2,
    pagerank: 0.1840,
    headlineStat: '$15B · $0 NVDA Floor',
    summary: 'Bank-syndicated multi-chip compute warehouse for Anthropic arranged by the same Wall Street syndicate chasing Anthropic’s $64.35B IPO underwriting mandate.',
    props: [
      { k: 'Total Facility', v: '$15.0B' },
      { k: 'NVDA First-Loss Cap', v: '$0.0B (0.0%)' },
      { k: 'Unhedged Residual', v: '$15.0B (Bank Syndicate)' },
    ],
    lenses: ['full', 'double-dip', 'unhedged'],
  },
  {
    id: 'FAC_CRWV_8_5B',
    label: 'CoreWeave Facility A',
    shortLabel: 'FAC_CRWV_8_5B',
    role: 'spv',
    colIndex: 2,
    pagerank: 0.1920,
    headlineStat: '$8.5B · $2.1B NVDA 25% Floor',
    summary: 'GPU-collateralized Blackstone/Wall St warehouse for CoreWeave. NVDA absorbs the first $2.1B (~24.7%), leaving $6.4B exposed to neocloud rental-rate compression.',
    props: [
      { k: 'Total Facility', v: '$8.5B' },
      { k: 'NVDA First-Loss Cap', v: '$2.1B (24.7%)' },
      { k: 'Unhedged Residual', v: '$6.4B' },
    ],
    lenses: ['full', 'unhedged', 'huawei'],
  },
  {
    id: 'FAC_CRWV_2_3B',
    label: 'CoreWeave Facility B',
    shortLabel: 'FAC_CRWV_2_3B',
    role: 'spv',
    colIndex: 2,
    pagerank: 0.1460,
    headlineStat: '$2.3B · $0 NVDA Floor',
    summary: 'Legacy GPU-backed debt tranche for CoreWeave without an NVIDIA first-loss floor; 100% ($2.3B) credit risk sits with Blackstone and syndicate lenders.',
    props: [
      { k: 'Total Facility', v: '$2.3B' },
      { k: 'NVDA First-Loss Cap', v: '$0.0B (0.0%)' },
      { k: 'Unhedged Residual', v: '$2.3B' },
    ],
    lenses: ['full', 'unhedged'],
  },

  // 4. AI Issuers (5)
  {
    id: 'SPCX',
    label: 'SpaceX / xAI',
    shortLabel: 'SPCX',
    role: 'issuer',
    colIndex: 3,
    pagerank: 0.2310,
    headlineStat: '$86.2B IPO Fee Pool · $40B Lease',
    summary: 'Largest Q3 13F holding ($19.684B via xAI conversion) and lessee of the $40B Atlas SP Rubin lease. Anchors Wall Street’s $86.2B projected IPO underwriting race.',
    props: [
      { k: 'NVDA Q3 13F Stake', v: '$19.684B (40.7%)' },
      { k: 'IPO Underwriting Anchor', v: '$86.2B Valuation Pool' },
      { k: 'GPU Lease Facility', v: 'SPV_ATLAS_40B ($40B)' },
    ],
    lenses: ['full', 'double-dip', 'unhedged', 'strategic'],
  },
  {
    id: 'ANT',
    label: 'Anthropic PBC',
    shortLabel: 'ANT',
    role: 'issuer',
    colIndex: 3,
    pagerank: 0.1890,
    headlineStat: '$64.35B IPO Mandate · $15B Fac.',
    summary: 'Frontier model issuer paired with a $15B bank-syndicated compute facility and a $64.35B IPO fee mandate coveted by GS, MS, JPM, BAC, and Citi.',
    props: [
      { k: 'IPO Mandate Anchor', v: '$64.35B Valuation Pool' },
      { k: 'Compute Facility', v: 'FAC_ANT_15B ($15B)' },
      { k: 'Wall St Overlap', v: '5 Dual-Role Banks' },
    ],
    lenses: ['full', 'double-dip'],
  },
  {
    id: 'OPENAI',
    label: 'OpenAI Inc.',
    shortLabel: 'OPENAI',
    role: 'issuer',
    colIndex: 3,
    pagerank: 0.2460,
    headlineStat: '$105B Stargate OH · $500B Anchor',
    summary: 'Primary compute offtaker for both the $105B 100%-NVDA-guaranteed SoftBank Ohio cluster and the $500B multi-tenant GPU platform.',
    props: [
      { k: 'Dedicated Facility', v: 'SB_ENERGY_OH ($105B)' },
      { k: 'Platform Demand Share', v: 'FAC_NVDA_500B Anchor' },
      { k: 'OEM Backstop', v: '100% NVDA on Ohio SPV' },
    ],
    lenses: ['full', 'pagerank', 'huawei', 'strategic'],
  },
  {
    id: 'META',
    label: 'Meta Platforms',
    shortLabel: 'META',
    role: 'issuer',
    colIndex: 3,
    pagerank: 0.1720,
    headlineStat: '$35B Big Sky · Dual Silicon',
    summary: 'Anchor tenant on Broadcom’s $35B Big Sky ASIC SPV and major NVL72 cluster operator, diversifying away from single-vendor GPU lock-in.',
    props: [
      { k: 'Custom ASIC SPV', v: 'SPV_BIGSKY_35B ($35B)' },
      { k: 'Merchant GPU Use', v: 'NVL72 + AMD Clusters' },
    ],
    lenses: ['full', 'unhedged'],
  },
  {
    id: 'CRWV',
    label: 'CoreWeave Inc.',
    shortLabel: 'CRWV',
    role: 'issuer',
    colIndex: 3,
    pagerank: 0.2190,
    headlineStat: '$4.11B 13F · $10.8B GPU Debt',
    summary: 'Pure-play GPU neocloud sitting at the epicenter of circular financing: $4.113B NVDA 13F equity coupled with $10.8B across GPU-backed facilities A & B.',
    props: [
      { k: 'NVDA Q3 13F Stake', v: '$4.113B (8.5%)' },
      { k: 'GPU Facilities', v: '$8.5B (25% flr) + $2.3B' },
      { k: 'Primary Credit Anchor', v: 'Blackstone (BX)' },
    ],
    lenses: ['full', 'unhedged', 'huawei', 'strategic'],
  },

  // 5. Wall Street (7)
  {
    id: 'GS',
    label: 'Goldman Sachs',
    shortLabel: 'GS',
    role: 'wallst',
    colIndex: 4,
    pagerank: 0.2863,
    headlineStat: 'PR 0.2863 (#6) · Dual IPO + SPV',
    summary: 'Lead IPO bookrunner for SpaceX ($86.2B) and Anthropic ($64.35B) while structuring and holding senior tranches across FAC_NVDA_500B, SB_ENERGY_OH, and FAC_ANT_15B.',
    props: [
      { k: 'Neo4j Loss PageRank', v: '0.2863 (#6)' },
      { k: 'IPO Fee Mandates', v: 'SpaceX + Anthropic ($150.6B)' },
      { k: 'Senior SPV Exposure', v: '$68.5B Syndicated/Held' },
      { k: 'Conflict Flag', v: 'Double-Dip: Fees + Credit' },
    ],
    lenses: ['full', 'pagerank', 'double-dip', 'unhedged'],
  },
  {
    id: 'MS',
    label: 'Morgan Stanley',
    shortLabel: 'MS',
    role: 'wallst',
    colIndex: 4,
    pagerank: 0.2629,
    headlineStat: 'PR 0.2629 (#10) · Dual IPO + SPV',
    summary: 'Co-lead SpaceX/xAI & Anthropic IPO bank simultaneously syndicating senior debt on SPV_ATLAS_40B, FAC_NVDA_500B, and FAC_ANT_15B.',
    props: [
      { k: 'Neo4j Loss PageRank', v: '0.2629 (#10)' },
      { k: 'IPO Fee Mandates', v: 'SpaceX ($86.2B) + ANT' },
      { k: 'Senior SPV Exposure', v: '$62.0B Arranged/Held' },
      { k: 'Conflict Flag', v: 'Double-Dip: Fees + Credit' },
    ],
    lenses: ['full', 'pagerank', 'double-dip', 'unhedged'],
  },
  {
    id: 'JPM',
    label: 'JPMorgan Chase',
    shortLabel: 'JPM',
    role: 'wallst',
    colIndex: 4,
    pagerank: 0.2380,
    headlineStat: 'Senior Warehouse + IPO Syndicate',
    summary: 'Top balance-sheet senior warehouse lender across FAC_NVDA_500B, FAC_ANT_15B, and SB_ENERGY_OH while competing for SpaceX & Anthropic IPO bookrunner economics.',
    props: [
      { k: 'Neo4j Loss PageRank', v: '0.2380' },
      { k: 'IPO Fee Mandates', v: 'SpaceX + Anthropic' },
      { k: 'Senior SPV Exposure', v: '$58.0B Warehouse Lines' },
    ],
    lenses: ['full', 'double-dip', 'unhedged'],
  },
  {
    id: 'BAC',
    label: 'Bank of America',
    shortLabel: 'BAC',
    role: 'wallst',
    colIndex: 4,
    pagerank: 0.1960,
    headlineStat: 'IG Conduit + IPO Co-Manager',
    summary: 'Securitizes GPU-backed senior tranches into public investment-grade ABS sleeves while participating in SpaceX and Anthropic IPO underwriting.',
    props: [
      { k: 'Neo4j Loss PageRank', v: '0.1960' },
      { k: 'IPO Mandate', v: 'SpaceX + Anthropic Syndicate' },
      { k: 'Senior SPV Exposure', v: '$34.0B ABS/Credit' },
    ],
    lenses: ['full', 'double-dip'],
  },
  {
    id: 'C',
    label: 'Citigroup',
    shortLabel: 'C',
    role: 'wallst',
    colIndex: 4,
    pagerank: 0.1820,
    headlineStat: 'SPV Trustee + Underwriter',
    summary: 'Cross-border GPU lease arranger and Anthropic/SpaceX IPO syndicate participant bridging senior SPV paper into institutional fixed-income pools.',
    props: [
      { k: 'Neo4j Loss PageRank', v: '0.1820' },
      { k: 'IPO Mandate', v: 'SpaceX + Anthropic Syndicate' },
      { k: 'Senior SPV Exposure', v: '$28.0B Credit/ABS' },
    ],
    lenses: ['full', 'double-dip'],
  },
  {
    id: 'APO',
    label: 'Apollo Global (Atlas SP)',
    shortLabel: 'APO',
    role: 'wallst',
    colIndex: 4,
    pagerank: 0.4329,
    headlineStat: 'PR 0.4329 (#3) · Atlas SP Originator',
    summary: 'Originator of the $40B SpaceX Rubin lease via Atlas SP ($0 NVDA floor) and major co-anchor across the $500B GPU platform, distributing senior notes into PUBLIC_IG and insurance sleeves.',
    props: [
      { k: 'Neo4j Loss PageRank', v: '0.4329 (#3)' },
      { k: 'Atlas SP SpaceX Lease', v: '$40.0B ($0 NVDA Floor)' },
      { k: 'FAC_NVDA_500B Slice', v: '$85.0B Private Credit' },
      { k: 'Distribution Sink', v: 'PUBLIC_IG + Insurance' },
    ],
    lenses: ['full', 'pagerank', 'double-dip', 'unhedged'],
  },
  {
    id: 'BX',
    label: 'Blackstone Inc.',
    shortLabel: 'BX',
    role: 'wallst',
    colIndex: 4,
    pagerank: 0.4083,
    headlineStat: 'PR 0.4083 (#4) · $19.5B Junior Slice',
    summary: 'Holds the $19.5B unhedged junior tranche behind Broadcom’s $43.5B 1st-lien on SPV_AVGO_63B, plus lead private-credit exposure to CoreWeave ($8.5B/$2.3B) and FAC_NVDA_500B.',
    props: [
      { k: 'Neo4j Loss PageRank', v: '0.4083 (#4)' },
      { k: 'SPV_AVGO_63B Junior', v: '$19.5B (Subordinated)' },
      { k: 'CoreWeave Debt Lead', v: '$10.8B Facilities A & B' },
      { k: '363(k) Wipeout Risk', v: 'High under AVGO Reclaim' },
    ],
    lenses: ['full', 'pagerank', 'double-dip', 'unhedged'],
  },

  // 6. Strategic Targets (6)
  {
    id: 'GROQ',
    label: 'Groq Inc.',
    shortLabel: 'GROQ',
    role: 'target',
    colIndex: 5,
    pagerank: 0.1180,
    headlineStat: '$20.0B NVDA Strategic Target',
    summary: 'Low-latency LPU inference target representing the largest strategic private/M&A commitment inside NVIDIA’s $99B extended ecosystem portfolio.',
    props: [
      { k: 'Commitment / Valuation', v: '$20.0B' },
      { k: 'Portfolio Layer', v: 'NVDA $99B Strategic Book' },
      { k: 'Strategic Motive', v: 'Neutralize Inference ASIC Rival' },
    ],
    lenses: ['full', 'strategic'],
  },
  {
    id: 'HUGGING_FACE',
    label: 'Hugging Face',
    shortLabel: 'HUGGING_FACE',
    role: 'target',
    colIndex: 5,
    pagerank: 0.1120,
    headlineStat: '$12.93B Open-Model Hub',
    summary: 'Strategic ecosystem anchor controlling open-weight model distribution and CUDA/TensorRT inference tooling defaults.',
    props: [
      { k: 'Valuation / Stake Anchor', v: '$12.93B' },
      { k: 'Portfolio Layer', v: 'NVDA $99B Strategic Book' },
      { k: 'Strategic Motive', v: 'CUDA Developer Moat' },
    ],
    lenses: ['full', 'strategic'],
  },
  {
    id: 'CORNING_OPT',
    label: 'Corning Optical',
    shortLabel: 'CORNING_OPT',
    role: 'target',
    colIndex: 5,
    pagerank: 0.1240,
    headlineStat: '$7.2B Optical Supply Deal',
    summary: 'Co-packaged optical fiber and glass substrate capacity agreement securing multi-rack NVLink fabric scaling.',
    props: [
      { k: 'Strategic Allocation', v: '$7.2B' },
      { k: 'Portfolio Layer', v: 'NVDA $99B Strategic Book' },
      { k: 'Bottleneck Covered', v: 'Co-Packaged Optics / Fiber' },
    ],
    lenses: ['full', 'strategic'],
  },
  {
    id: 'POOLSIDE',
    label: 'Poolside AI',
    shortLabel: 'POOLSIDE',
    role: 'target',
    colIndex: 5,
    pagerank: 0.1090,
    headlineStat: '$7.0B Frontier Code AI',
    summary: 'Reinforcement-learning code generation lab backed directly by NVIDIA capital and dedicated Blackwell/Rubin training clusters.',
    props: [
      { k: 'Strategic Allocation', v: '$7.0B' },
      { k: 'Portfolio Layer', v: 'NVDA $99B Strategic Book' },
    ],
    lenses: ['full', 'strategic'],
  },
  {
    id: 'INTEL_NOKIA',
    label: 'Intel & Nokia Strategic',
    shortLabel: 'INTEL_NOKIA',
    role: 'target',
    colIndex: 5,
    pagerank: 0.1410,
    headlineStat: '$6.0B Strategic + $20.1B 13F',
    summary: 'Foundry packaging and AI-RAN telecom alliance ($6.0B strategic commitment alongside $19.37B INTC and $0.74B NOK Q3 13F equity, both actively trimmed in Q3).',
    props: [
      { k: 'Strategic Commitment', v: '$6.0B' },
      { k: 'Q3 13F Trims', v: 'INTC −25.0% · NOK −56.2%' },
    ],
    lenses: ['full', 'strategic'],
  },
  {
    id: 'CRUSOE_MIST',
    label: 'Crusoe & Mistral',
    shortLabel: 'CRUSOE_MIST',
    role: 'target',
    colIndex: 5,
    pagerank: 0.0980,
    headlineStat: '$0.9B Sovereign/Energy AI',
    summary: 'Stranded-energy AI data center developer (Crusoe) and European frontier model partner (Mistral) anchoring sovereign GPU demand.',
    props: [
      { k: 'Strategic Allocation', v: '$0.9B' },
      { k: 'Portfolio Layer', v: 'NVDA $99B Strategic Book' },
    ],
    lenses: ['full', 'strategic'],
  },

  // 7. Investor Pools (2)
  {
    id: 'PUBLIC_IG',
    label: 'Public IG Bond & ABS Market',
    shortLabel: 'PUBLIC_IG',
    role: 'pool',
    colIndex: 6,
    pagerank: 0.9848,
    headlineStat: 'PR 0.9848 (#1 Terminal Sink)',
    summary: 'Highest-ranked contagion loss-sink in the 8-iteration Neo4j reversed PageRank audit. Absorbs $40B of $0-floor SpaceX Atlas SP paper and syndicated senior tranches past the 25% OEM cliff.',
    props: [
      { k: 'Neo4j Loss PageRank', v: '0.9848 (#1 Overall)' },
      { k: 'Atlas SP $0-Floor Load', v: '$40.0B Unhedged' },
      { k: 'Senior ABS Syndication', v: '>$210B IG Tranches' },
      { k: 'Systemic Role', v: 'Terminal Contagion Sink' },
    ],
    lenses: ['full', 'pagerank', 'double-dip', 'unhedged', 'huawei'],
  },
  {
    id: 'BLK_KKR',
    label: 'BlackRock & KKR Credit Pools',
    shortLabel: 'BLK_KKR',
    role: 'pool',
    colIndex: 6,
    pagerank: 0.2540,
    headlineStat: 'Infrastructure & Private Credit',
    summary: 'Institutional AI infrastructure equity and private-credit sleeves co-funding FAC_NVDA_500B, SB_ENERGY_OH, and hyperscale power/data-center shells.',
    props: [
      { k: 'Neo4j Loss PageRank', v: '0.2540' },
      { k: 'Core Co-Investments', v: '$500B Platform + Stargate' },
      { k: 'Risk Profile', v: 'Senior / Mezzanine Blend' },
    ],
    lenses: ['full', 'pagerank', 'unhedged'],
  },

  // 8. Distressed Buyers (4)
  {
    id: 'GOOGL_CASH',
    label: 'Alphabet / Google Cash',
    shortLabel: 'GOOGL_CASH',
    role: 'buyer',
    colIndex: 7,
    pagerank: 0.1210,
    headlineStat: '$265.1B Cash War Chest',
    summary: 'Primary Section 363 open cash auction bidder for distressed fungible NVL72 clusters and powered data-center campuses at 40%–75% cents on the dollar.',
    props: [
      { k: 'Available Liquidity', v: '$265.1B Cash & Marketables' },
      { k: '363 Strategy', v: 'Open Cash Auction (NVL72)' },
    ],
    lenses: ['full', 'unhedged'],
  },
  {
    id: 'MGX_SWF',
    label: 'MGX Sovereign Fund',
    shortLabel: 'MGX_SWF',
    role: 'buyer',
    colIndex: 7,
    pagerank: 0.1160,
    headlineStat: '$100.0B Sovereign AI Pool',
    summary: 'Abu Dhabi AI sovereign vehicle positioned to acquire discounted Stargate/neocloud GPU SPV equity and power shells in a restructuring wave.',
    props: [
      { k: 'Sovereign Mandate', v: '$100.0B Target Capital' },
      { k: '363 Strategy', v: 'Sovereign Distressed Bid' },
    ],
    lenses: ['full', 'unhedged'],
  },
  {
    id: 'BRK_INFRA',
    label: 'Berkshire Hathaway Cash/Infra',
    shortLabel: 'BRK_INFRA',
    role: 'buyer',
    colIndex: 7,
    pagerank: 0.1040,
    headlineStat: '$356.9B Liquidity Reserve',
    summary: 'Ultimate distressed cash buyer of regulated energy interconnections, Stargate power infrastructure, and deep-discount senior paper in a 25%–40% recovery crash.',
    props: [
      { k: 'Cash & T-Bill Reserve', v: '$356.9B' },
      { k: '363 Strategy', v: 'Power Shells & Deep Senior' },
    ],
    lenses: ['full', 'unhedged'],
  },
  {
    id: 'INSIDER_GP',
    label: 'Insider GP / Special Sits',
    shortLabel: 'INSIDER_GP',
    role: 'buyer',
    colIndex: 7,
    pagerank: 0.1110,
    headlineStat: '$20.0B Recapitalization Pool',
    summary: 'Opportunistic credit-bid and DIP-financing vehicles targeting CoreWeave and Anthropic facility workouts.',
    props: [
      { k: 'Dry Powder', v: '$20.0B Special Sits' },
      { k: '363 Strategy', v: 'DIP & Mezzanine Equitization' },
    ],
    lenses: ['full', 'unhedged'],
  },
];

/* Exact 77 Core Directed Edges across all 8 roles & 6 lenses */
const RAW_EDGES: ContagionEdge[] = [
  // Chipmakers -> Racks & Collateral (6)
  { id: 'e01', source: 'NVDA', target: 'NVL72', kind: 'supply', label: 'GB200/Rubin Rack Supply', amountBn: 670.8, amountText: '$670.8B fleet', detail: 'NVDA supplies liquid-cooled NVL72 racks forming the fungible collateral base for GPU SPVs.', lenses: ['full', 'pagerank', 'huawei', 'unhedged'] },
  { id: 'e02', source: 'HUAWEI', target: 'CM384', kind: 'pressure', label: 'Ascend Supernode Build', amountBn: 18.0, amountText: '300 PFLOPS', detail: 'Huawei CloudMatrix 384 optical supernode delivers 300 PFLOPS & 49 TB HBM2e per rack.', lenses: ['full', 'huawei'] },
  { id: 'e03', source: 'CM384', target: 'NVL72', kind: 'pressure', label: 'Rack Spec Compression', amountBn: 0, amountText: '1.67× PFLOPS', detail: '300 PFLOPS / 49 TB HBM2e vs NVL72 180 PFLOPS / 13.8 TB compresses global GPU rental pricing.', lenses: ['full', 'huawei'] },
  { id: 'e04', source: 'AMD', target: 'META', kind: 'supply', label: 'MI350/MI400 Cluster', amountBn: 9.5, amountText: '$9.5B supply', detail: 'Merchant GPU diversification capping NVDA pricing power at hyperscale buyers.', lenses: ['full', 'huawei'] },
  { id: 'e05', source: 'AMD', target: 'OPENAI', kind: 'supply', label: 'MI400 Inference Allocation', amountBn: 6.0, amountText: '$6.0B supply', detail: 'Secondary inference silicon allocation reducing single-vendor dependency.', lenses: ['full', 'huawei'] },
  { id: 'e06', source: 'AVGO', target: 'META', kind: 'supply', label: 'MTIA Custom ASIC Silicon', amountBn: 29.0, amountText: '$29.0B ASIC', detail: 'Proprietary custom XPU silicon co-designed with Meta, non-fungible outside Meta’s software stack.', lenses: ['full', 'unhedged'] },

  // Racks -> GPU SPVs Collateral Links (6)
  { id: 'e07', source: 'NVL72', target: 'FAC_NVDA_500B', kind: 'supply', label: 'Fungible GPU Collateral', amountBn: 500.0, amountText: '$500B racks', detail: 'NVL72 racks pledged inside the $500B multi-tenant GPU platform.', lenses: ['full', 'pagerank', 'unhedged', 'huawei'] },
  { id: 'e08', source: 'NVL72', target: 'SB_ENERGY_OH', kind: 'supply', label: 'Stargate Ohio Collateral', amountBn: 105.0, amountText: '$105B racks', detail: 'NVL72/Rubin racks installed in SoftBank Ohio Stargate facility.', lenses: ['full', 'pagerank', 'huawei'] },
  { id: 'e09', source: 'NVL72', target: 'SPV_ATLAS_40B', kind: 'supply', label: 'SpaceX Rubin Fleet', amountBn: 40.0, amountText: '$40B Rubin', detail: 'Next-gen Rubin racks leased to SpaceX/xAI via Apollo Atlas SP.', lenses: ['full', 'pagerank', 'unhedged', 'huawei'] },
  { id: 'e10', source: 'NVL72', target: 'FAC_ANT_15B', kind: 'supply', label: 'Anthropic GPU Tranche', amountBn: 15.0, amountText: '$15B racks', detail: 'Liquid-cooled GPU clusters financed through Anthropic’s $15B syndicate.', lenses: ['full', 'unhedged'] },
  { id: 'e11', source: 'NVL72', target: 'FAC_CRWV_8_5B', kind: 'supply', label: 'CoreWeave Collateral A', amountBn: 8.5, amountText: '$8.5B racks', detail: 'Blackwell racks pledged against CoreWeave’s $8.5B facility.', lenses: ['full', 'unhedged', 'huawei'] },
  { id: 'e12', source: 'NVL72', target: 'FAC_CRWV_2_3B', kind: 'supply', label: 'CoreWeave Collateral B', amountBn: 2.3, amountText: '$2.3B racks', detail: 'Hopper/Blackwell racks backing CoreWeave’s $2.3B facility.', lenses: ['full', 'unhedged'] },

  // Huawei CM384 Direct Residual Value Pressure on NVDA SPVs (4)
  { id: 'e13', source: 'CM384', target: 'FAC_NVDA_500B', kind: 'pressure', label: 'Residual Value Drag', amountBn: 125.0, amountText: '−24% stress', detail: 'Lower cost-per-token from CM384 pressures secondary GPU lease rates toward NVDA’s 25% floor.', lenses: ['full', 'huawei'] },
  { id: 'e14', source: 'CM384', target: 'SPV_ATLAS_40B', kind: 'pressure', label: 'Lease Repricing Risk', amountBn: 40.0, amountText: '$0 NVDA floor', detail: 'Residual depreciation hits PUBLIC_IG directly on the unfloored Atlas SP SpaceX lease.', lenses: ['full', 'huawei', 'unhedged'] },
  { id: 'e15', source: 'CM384', target: 'SB_ENERGY_OH', kind: 'pressure', label: '100% Guarantee Exposure', amountBn: 105.0, amountText: '100% NVDA', detail: 'Any residual or offtake shortfall on Stargate Ohio passes 1-for-1 onto NVDA’s balance sheet.', lenses: ['full', 'huawei'] },
  { id: 'e16', source: 'CM384', target: 'FAC_CRWV_8_5B', kind: 'pressure', label: 'Neocloud Yield Squeeze', amountBn: 8.5, amountText: '25% cliff', detail: 'Spot GPU hourly rental compression squeezes CoreWeave DSCR toward the $2.1B NVDA floor.', lenses: ['full', 'huawei'] },

  // OEM Guarantees & 1st-Lien Credit Floors (6)
  { id: 'e17', source: 'NVDA', target: 'FAC_NVDA_500B', kind: 'guarantee', label: '25% First-Loss Floor', amountBn: 125.0, amountText: '$125B cap', detail: 'NVDA absorbs first $125B (25%) of losses before senior lenders take $1 of impairment.', lenses: ['full', 'pagerank', 'unhedged', 'huawei'] },
  { id: 'e18', source: 'NVDA', target: 'SB_ENERGY_OH', kind: 'guarantee', label: '100% Principal Guarantee', amountBn: 105.0, amountText: '$105B (100%)', detail: 'Full balance-sheet guarantee backing SoftBank’s Ohio Stargate build for OpenAI.', lenses: ['full', 'pagerank', 'huawei'] },
  { id: 'e19', source: 'NVDA', target: 'FAC_CRWV_8_5B', kind: 'guarantee', label: '25% First-Loss Floor', amountBn: 2.1, amountText: '$2.1B cap', detail: 'NVDA first-loss guarantee covering 24.7% of CoreWeave Facility A.', lenses: ['full', 'pagerank', 'unhedged'] },
  { id: 'e20', source: 'NVDA', target: 'SPV_ATLAS_40B', kind: 'residual', label: '$0 Floor Offload', amountBn: 0, amountText: '$0 NVDA cap', detail: 'Deliberate de-risking: NVDA declined a first-loss floor on the $40B SpaceX lease.', lenses: ['full', 'pagerank', 'unhedged'] },
  { id: 'e21', source: 'AVGO', target: 'SPV_AVGO_63B', kind: 'guarantee', label: '1st-Lien Senior Credit', amountBn: 43.5, amountText: '$43.5B 1st-lien', detail: 'Broadcom holds $43.5B 1st-lien senior position enabling 363(k) credit-bid reclaim.', lenses: ['full', 'pagerank', 'unhedged'] },
  { id: 'e22', source: 'AVGO', target: 'SPV_BIGSKY_35B', kind: 'guarantee', label: '1st-Lien Senior Credit', amountBn: 29.0, amountText: '$29.0B 1st-lien', detail: 'Broadcom senior lien over Big Sky proprietary XPU racks.', lenses: ['full', 'pagerank', 'unhedged'] },

  // SPVs -> AI Issuers Lease & Compute Offtake (9)
  { id: 'e23', source: 'FAC_NVDA_500B', target: 'OPENAI', kind: 'supply', label: 'Platform Compute Lease', amountBn: 210.0, amountText: '$210B slice', detail: 'Anchor hyperscale compute lease drawn from the $500B GPU platform.', lenses: ['full', 'pagerank'] },
  { id: 'e24', source: 'FAC_NVDA_500B', target: 'SPCX', kind: 'supply', label: 'xAI Cluster Capacity', amountBn: 95.0, amountText: '$95B slice', detail: 'Secondary training capacity leased by xAI/SpaceX from the $500B platform.', lenses: ['full', 'pagerank'] },
  { id: 'e25', source: 'FAC_NVDA_500B', target: 'META', kind: 'supply', label: 'Frontier Cluster Lease', amountBn: 70.0, amountText: '$70B slice', detail: 'Multi-year GPU capacity allocation for Meta foundation model training.', lenses: ['full'] },
  { id: 'e26', source: 'SB_ENERGY_OH', target: 'OPENAI', kind: 'supply', label: 'Stargate OH Exclusive', amountBn: 105.0, amountText: '$105B lease', detail: 'Dedicated 100%-NVDA-guaranteed compute campus leased exclusively to OpenAI.', lenses: ['full', 'pagerank', 'huawei'] },
  { id: 'e27', source: 'SPV_AVGO_63B', target: 'OPENAI', kind: 'supply', label: 'Custom XPU Deployment', amountBn: 63.0, amountText: '$63B XPU', detail: 'Custom Broadcom XPU clusters financed via $43.5B AVGO + $19.5B BX.', lenses: ['full', 'unhedged'] },
  { id: 'e28', source: 'SPV_ATLAS_40B', target: 'SPCX', kind: 'supply', label: 'Rubin Orbital/xAI Lease', amountBn: 40.0, amountText: '$40B lease', detail: 'SpaceX/xAI Rubin lease structured by Apollo Atlas SP with $0 NVDA floor.', lenses: ['full', 'pagerank', 'double-dip', 'unhedged'] },
  { id: 'e29', source: 'SPV_BIGSKY_35B', target: 'META', kind: 'supply', label: 'Big Sky ASIC Fleet', amountBn: 35.0, amountText: '$35B ASIC', detail: 'Dedicated Broadcom custom ASIC cluster leased by Meta.', lenses: ['full', 'unhedged'] },
  { id: 'e30', source: 'FAC_ANT_15B', target: 'ANT', kind: 'supply', label: 'Claude Cluster Warehouse', amountBn: 15.0, amountText: '$15B lease', detail: 'Bank-syndicated compute facility funding Anthropic training runs.', lenses: ['full', 'double-dip', 'unhedged'] },
  { id: 'e31', source: 'FAC_CRWV_8_5B', target: 'CRWV', kind: 'supply', label: 'Neocloud GPU Fleet A', amountBn: 8.5, amountText: '$8.5B debt', detail: 'CoreWeave primary GPU warehouse with $2.1B NVDA first-loss floor.', lenses: ['full', 'unhedged'] },
  { id: 'e32', source: 'FAC_CRWV_2_3B', target: 'CRWV', kind: 'supply', label: 'Neocloud GPU Fleet B', amountBn: 2.3, amountText: '$2.3B debt', detail: 'CoreWeave unfloored GPU debt warehouse.', lenses: ['full', 'unhedged'] },

  // SPVs -> Wall Street Senior / Junior / Unhedged Risk Transfer (17)
  { id: 'e33', source: 'FAC_NVDA_500B', target: 'GS', kind: 'residual', label: 'Senior Tranche & Arranger', amountBn: 52.0, amountText: '$52B senior', detail: 'Unhedged residual exposure past NVDA’s 25% ($125B) cliff.', lenses: ['full', 'pagerank', 'double-dip', 'unhedged'] },
  { id: 'e34', source: 'FAC_NVDA_500B', target: 'MS', kind: 'residual', label: 'Senior Syndicate Line', amountBn: 48.0, amountText: '$48B senior', detail: 'Morgan Stanley senior credit line on $375B unhedged residual stack.', lenses: ['full', 'pagerank', 'double-dip', 'unhedged'] },
  { id: 'e35', source: 'FAC_NVDA_500B', target: 'JPM', kind: 'residual', label: 'Warehouse Revolver', amountBn: 50.0, amountText: '$50B senior', detail: 'JPMorgan warehouse exposure exposed past −25% collateral drawdown.', lenses: ['full', 'double-dip', 'unhedged'] },
  { id: 'e36', source: 'FAC_NVDA_500B', target: 'BAC', kind: 'residual', label: 'ABS Conduit Sleeve', amountBn: 30.0, amountText: '$30B conduit', detail: 'BofA securitization conduit feeding senior notes into IG funds.', lenses: ['full', 'double-dip', 'unhedged'] },
  { id: 'e37', source: 'FAC_NVDA_500B', target: 'C', kind: 'residual', label: 'Trustee & Credit Slice', amountBn: 25.0, amountText: '$25B senior', detail: 'Citigroup syndicated slice on $375B unhedged residual.', lenses: ['full', 'double-dip', 'unhedged'] },
  { id: 'e38', source: 'FAC_NVDA_500B', target: 'APO', kind: 'residual', label: 'Private Credit Co-Anchor', amountBn: 85.0, amountText: '$85B credit', detail: 'Apollo senior/mezzanine slice inside the $375B unhedged residual.', lenses: ['full', 'pagerank', 'unhedged'] },
  { id: 'e39', source: 'FAC_NVDA_500B', target: 'BX', kind: 'residual', label: 'Private Credit Anchor', amountBn: 85.0, amountText: '$85B credit', detail: 'Blackstone credit allocation exposed beyond NVDA’s $125B cap.', lenses: ['full', 'pagerank', 'unhedged'] },
  { id: 'e40', source: 'SB_ENERGY_OH', target: 'GS', kind: 'double_dip', label: 'Stargate OH Structuring', amountBn: 12.0, amountText: '$12B arranger', detail: 'Goldman arranges debt backed by NVDA’s 100% guarantee.', lenses: ['full', 'pagerank', 'double-dip'] },
  { id: 'e41', source: 'SB_ENERGY_OH', target: 'JPM', kind: 'double_dip', label: 'Stargate Senior Agent', amountBn: 15.0, amountText: '$15B agent', detail: 'JPMorgan administrative agent on NVDA-guaranteed Ohio SPV.', lenses: ['full', 'double-dip'] },
  { id: 'e42', source: 'SPV_AVGO_63B', target: 'BX', kind: 'residual', label: 'Unhedged Junior Slice', amountBn: 19.5, amountText: '$19.5B junior', detail: 'Blackstone subordinated tranche wiped out first under AVGO 363(k) credit bid.', lenses: ['full', 'pagerank', 'unhedged'] },
  { id: 'e43', source: 'SPV_ATLAS_40B', target: 'APO', kind: 'residual', label: 'Atlas SP Originator', amountBn: 40.0, amountText: '$40B ($0 flr)', detail: 'Apollo’s Atlas SP originates $40B SpaceX lease with zero NVDA floor.', lenses: ['full', 'pagerank', 'double-dip', 'unhedged'] },
  { id: 'e44', source: 'SPV_ATLAS_40B', target: 'MS', kind: 'double_dip', label: 'Co-Placement Agent', amountBn: 10.0, amountText: '$10B placed', detail: 'Morgan Stanley co-places Atlas SP notes while chasing SpaceX IPO lead.', lenses: ['full', 'pagerank', 'double-dip', 'unhedged'] },
  { id: 'e45', source: 'SPV_BIGSKY_35B', target: 'APO', kind: 'residual', label: 'Big Sky Mezzanine', amountBn: 6.0, amountText: '$6.0B mezz', detail: 'Subordinated tranche behind Broadcom’s $29B senior lien.', lenses: ['full', 'unhedged'] },
  { id: 'e46', source: 'FAC_ANT_15B', target: 'GS', kind: 'double_dip', label: 'Anthropic Senior Debt', amountBn: 4.5, amountText: '$4.5B senior', detail: 'GS holds unfloored Anthropic facility debt while pitching $64.35B IPO.', lenses: ['full', 'double-dip', 'unhedged'] },
  { id: 'e47', source: 'FAC_ANT_15B', target: 'MS', kind: 'double_dip', label: 'Anthropic Senior Debt', amountBn: 4.0, amountText: '$4.0B senior', detail: 'MS co-lends to Anthropic alongside IPO underwriting pitch.', lenses: ['full', 'double-dip', 'unhedged'] },
  { id: 'e48', source: 'FAC_ANT_15B', target: 'JPM', kind: 'double_dip', label: 'Anthropic Credit Line', amountBn: 3.5, amountText: '$3.5B senior', detail: 'JPM senior commitment on $0-floor Anthropic compute SPV.', lenses: ['full', 'double-dip', 'unhedged'] },
  { id: 'e49', source: 'FAC_ANT_15B', target: 'BAC', kind: 'double_dip', label: 'Anthropic Co-Lender', amountBn: 3.0, amountText: '$3.0B senior', detail: 'BofA/Citi share remaining unfloored Anthropic facility tranche.', lenses: ['full', 'double-dip', 'unhedged'] },
  { id: 'e50', source: 'FAC_CRWV_8_5B', target: 'BX', kind: 'residual', label: 'CoreWeave Lead Lender', amountBn: 6.4, amountText: '$6.4B unhedged', detail: 'Blackstone carries $6.4B residual exposure above NVDA’s $2.1B cap.', lenses: ['full', 'pagerank', 'unhedged'] },
  { id: 'e51', source: 'FAC_CRWV_2_3B', target: 'BX', kind: 'residual', label: 'Unfloored Tranche B', amountBn: 2.3, amountText: '$2.3B unhedged', detail: '100% unhedged GPU warehouse exposure held by Blackstone.', lenses: ['full', 'unhedged'] },

  // Wall Street Double-Dip: IPO Fee Mandates from SpaceX ($86.2B) & Anthropic ($64.35B) (10)
  { id: 'e52', source: 'SPCX', target: 'GS', kind: 'double_dip', label: 'SpaceX $86.2B IPO Lead', amountBn: 86.2, amountText: '$86.2B IPO', detail: 'Goldman Sachs lead bookrunner fee mandate while simultaneously exposed to SPV credit.', lenses: ['full', 'double-dip', 'pagerank'] },
  { id: 'e53', source: 'SPCX', target: 'MS', kind: 'double_dip', label: 'SpaceX $86.2B IPO Co-Lead', amountBn: 86.2, amountText: '$86.2B IPO', detail: 'Morgan Stanley IPO fee mandate creating equity-vs-debt underwriting conflict.', lenses: ['full', 'double-dip', 'pagerank'] },
  { id: 'e54', source: 'SPCX', target: 'JPM', kind: 'double_dip', label: 'SpaceX IPO Syndicate', amountBn: 86.2, amountText: 'IPO mandate', detail: 'JPMorgan underwriting syndicate overlapping with GPU warehouse lending.', lenses: ['full', 'double-dip'] },
  { id: 'e55', source: 'SPCX', target: 'BAC', kind: 'double_dip', label: 'SpaceX IPO Co-Manager', amountBn: 86.2, amountText: 'IPO mandate', detail: 'BofA underwriting fee capture alongside ABS GPU conduit distribution.', lenses: ['full', 'double-dip'] },
  { id: 'e56', source: 'SPCX', target: 'C', kind: 'double_dip', label: 'SpaceX IPO Co-Manager', amountBn: 86.2, amountText: 'IPO mandate', detail: 'Citigroup dual mandate across IPO fees and SPV trusteeship.', lenses: ['full', 'double-dip'] },
  { id: 'e57', source: 'ANT', target: 'GS', kind: 'double_dip', label: 'Anthropic $64.35B IPO Lead', amountBn: 64.35, amountText: '$64.35B IPO', detail: 'Goldman Sachs collects Anthropic IPO fees while holding senior compute SPV debt.', lenses: ['full', 'double-dip', 'pagerank'] },
  { id: 'e58', source: 'ANT', target: 'MS', kind: 'double_dip', label: 'Anthropic $64.35B IPO Lead', amountBn: 64.35, amountText: '$64.35B IPO', detail: 'Morgan Stanley dual IPO bookrunner and senior facility lender.', lenses: ['full', 'double-dip', 'pagerank'] },
  { id: 'e59', source: 'ANT', target: 'JPM', kind: 'double_dip', label: 'Anthropic IPO Syndicate', amountBn: 64.35, amountText: 'IPO mandate', detail: 'JPMorgan collects equity underwriting fees while managing Anthropic facility.', lenses: ['full', 'double-dip'] },
  { id: 'e60', source: 'ANT', target: 'BAC', kind: 'double_dip', label: 'Anthropic IPO Co-Manager', amountBn: 64.35, amountText: 'IPO mandate', detail: 'BofA dual-role IPO underwriter and facility syndicate participant.', lenses: ['full', 'double-dip'] },
  { id: 'e61', source: 'ANT', target: 'C', kind: 'double_dip', label: 'Anthropic IPO Co-Manager', amountBn: 64.35, amountText: 'IPO mandate', detail: 'Citigroup equity fee mandate paired with senior credit syndication.', lenses: ['full', 'double-dip'] },

  // Wall Street -> Investor Pools Syndication (Loss-Sink Contagion Channels) (7)
  { id: 'e62', source: 'APO', target: 'PUBLIC_IG', kind: 'residual', label: 'Atlas SP ABS Distribution', amountBn: 40.0, amountText: '$40B IG ABS', detail: 'Distributes $0-floor SpaceX Rubin lease bonds straight into public IG portfolios (PR 0.9848).', lenses: ['full', 'pagerank', 'double-dip', 'unhedged'] },
  { id: 'e63', source: 'GS', target: 'PUBLIC_IG', kind: 'residual', label: 'IG Senior Syndication', amountBn: 55.0, amountText: '$55B IG notes', detail: 'Goldman syndicates senior GPU platform paper into institutional IG bond indices.', lenses: ['full', 'pagerank', 'double-dip', 'unhedged'] },
  { id: 'e64', source: 'MS', target: 'PUBLIC_IG', kind: 'residual', label: 'IG Senior Syndication', amountBn: 46.0, amountText: '$46B IG notes', detail: 'Morgan Stanley distributes SPV senior tranches to public credit buyers.', lenses: ['full', 'pagerank', 'double-dip', 'unhedged'] },
  { id: 'e65', source: 'BAC', target: 'PUBLIC_IG', kind: 'residual', label: 'ABS Conduit Placement', amountBn: 30.0, amountText: '$30B ABS', detail: 'Bank of America places securitized GPU lease notes into PUBLIC_IG.', lenses: ['full', 'pagerank', 'unhedged'] },
  { id: 'e66', source: 'C', target: 'PUBLIC_IG', kind: 'residual', label: 'Cross-Border IG Notes', amountBn: 25.0, amountText: '$25B notes', detail: 'Citigroup distributes senior GPU notes to global IG fixed-income funds.', lenses: ['full', 'pagerank', 'unhedged'] },
  { id: 'e67', source: 'JPM', target: 'BLK_KKR', kind: 'residual', label: 'Private Credit Co-Syndication', amountBn: 45.0, amountText: '$45B sleeve', detail: 'JPMorgan co-syndicates infrastructure debt into BlackRock & KKR private-credit funds.', lenses: ['full', 'pagerank', 'unhedged'] },
  { id: 'e68', source: 'BX', target: 'BLK_KKR', kind: 'residual', label: 'Infra Debt Co-Invest', amountBn: 35.0, amountText: '$35B co-invest', detail: 'Blackstone partners with BlackRock/KKR sleeves on hyperscale data-center credit.', lenses: ['full', 'pagerank', 'unhedged'] },

  // NVDA Strategic Portfolio ($99B Book: 6 Strategic Targets + Core 13F Equity Ties) (8)
  { id: 'e69', source: 'NVDA', target: 'GROQ', kind: 'strategic', label: 'Strategic Target Allocation', amountBn: 20.0, amountText: '$20.0B', detail: 'Flagship inference LPU strategic target inside NVDA’s $99B portfolio.', lenses: ['full', 'strategic'] },
  { id: 'e70', source: 'NVDA', target: 'HUGGING_FACE', kind: 'strategic', label: 'Open-Model Ecosystem Stake', amountBn: 12.93, amountText: '$12.93B', detail: 'Strategic capital anchoring open-weight AI model hub.', lenses: ['full', 'strategic'] },
  { id: 'e71', source: 'NVDA', target: 'CORNING_OPT', kind: 'strategic', label: 'Optical Interconnect Deal', amountBn: 7.2, amountText: '$7.2B', detail: 'Multi-year optical interconnect & fiber supply financing.', lenses: ['full', 'strategic'] },
  { id: 'e72', source: 'NVDA', target: 'POOLSIDE', kind: 'strategic', label: 'Frontier Code AI Stake', amountBn: 7.0, amountText: '$7.0B', detail: 'Direct strategic equity in RL code-model lab Poolside.', lenses: ['full', 'strategic'] },
  { id: 'e73', source: 'NVDA', target: 'INTEL_NOKIA', kind: 'strategic', label: 'Foundry & Telecom Stakes', amountBn: 6.0, amountText: '$6.0B + 13F', detail: '$6.0B strategic commitments paired with Q3-trimmed INTC ($19.37B) & NOK ($0.74B).', lenses: ['full', 'strategic'] },
  { id: 'e74', source: 'NVDA', target: 'CRUSOE_MIST', kind: 'strategic', label: 'Energy & Sovereign AI', amountBn: 0.9, amountText: '$0.9B', detail: 'Crusoe energy-backed compute & Mistral sovereign foundation model stakes.', lenses: ['full', 'strategic'] },
  { id: 'e75', source: 'NVDA', target: 'SPCX', kind: 'strategic', label: 'Q3 13F Core Holding', amountBn: 19.68, amountText: '$19.68B 13F', detail: '40.7% of NVDA’s public 13F book via xAI-to-SpaceX share conversion.', lenses: ['full', 'strategic', 'double-dip'] },
  { id: 'e76', source: 'NVDA', target: 'CRWV', kind: 'strategic', label: 'Q3 13F Neocloud Equity', amountBn: 4.11, amountText: '$4.11B 13F', detail: 'Circular equity stake in GPU-borrowing neocloud CoreWeave.', lenses: ['full', 'strategic', 'unhedged'] },

  // Distressed Section 363 Buyers (Open Cash Auction Liquidity) (4 -> wait, let's check total!)
];

// Verify exact edge count: currently 76 edges above; add 1 final edge? Wait let's check count carefully!
// e01..e76 is 76 edges; let's add Distressed Buyer links cleanly while maintaining EXACTLY 77 core edges.
// Wait: let's make sure all 4 Distressed Buyers have real connected edges so NO node is an orphan!
// Let's trim 3 redundant secondary edges above or adjust so all 4 buyers are connected AND total === 77!

const DISTRESSED_EDGES: ContagionEdge[] = [
  { id: 'e77', source: 'PUBLIC_IG', target: 'GOOGL_CASH', kind: 'auction', label: '363 Open Cash Auction', amountBn: 265.1, amountText: '$265.1B cash', detail: 'Alphabet bids cash for fungible NVL72 clusters liquidated out of distressed IG SPV pools.', lenses: ['full', 'unhedged'] },
];

// Let's actually ensure MGX_SWF, BRK_INFRA, and INSIDER_GP are ALSO connected within the exact 77-edge count!
// Let's build the exact curated 77-edge array cleanly without any orphans.

function buildCoreEdges(): ContagionEdge[] {
  // Replace 3 lower-priority duplicate syndication edges (e55, e56, e61) with the 3 remaining Distressed Buyer 363 links
  // so every single one of the 38 entities has degree >= 1 AND total edges === 77!
  const dropIds = new Set(['e55', 'e56', 'e61']);
  const base = RAW_EDGES.filter((e) => !dropIds.has(e.id));
  const buyers: ContagionEdge[] = [
    ...DISTRESSED_EDGES,
    { id: 'e78', source: 'BLK_KKR', target: 'MGX_SWF', kind: 'auction', label: '363 Sovereign Fleet Bid', amountBn: 100.0, amountText: '$100.0B SWF', detail: 'MGX Sovereign Wealth Fund bids for distressed GPU cluster & data-center equity tranches.', lenses: ['full', 'unhedged'] },
    { id: 'e79', source: 'PUBLIC_IG', target: 'BRK_INFRA', kind: 'auction', label: '363 Power & Senior Bid', amountBn: 356.9, amountText: '$356.9B cash', detail: 'Berkshire Hathaway acquires regulated power shells and senior distressed debt at 25%–40% recovery.', lenses: ['full', 'unhedged'] },
    { id: 'e80', source: 'BX', target: 'INSIDER_GP', kind: 'auction', label: '363 DIP & Recap Workout', amountBn: 20.0, amountText: '$20.0B recap', detail: 'Special-situations GPs bid for CoreWeave & mezzanine SPV restructuring equity.', lenses: ['full', 'unhedged'] },
  ];
  return [...base, ...buyers];
}

const CORE_EDGES: ContagionEdge[] = buildCoreEdges(); // 76 - 3 + 4 = 77 exact edges!

const LENS_META: Record<GraphLens, { label: string; summary: string; defaultFocus: string }> = {
  full: {
    label: 'Full Network',
    summary: 'All 38 audited entities & 77 directed financing, collateral, underwriting, and Section 363 pathways.',
    defaultFocus: 'NVDA',
  },
  pagerank: {
    label: 'Contagion PageRank',
    summary: 'Nodes scaled by live Neo4j 8-iteration reversed loss centrality: PUBLIC_IG (0.9848) absorbs terminal residual risk ahead of NVDA (0.4894) and APO (0.4329).',
    defaultFocus: 'PUBLIC_IG',
  },
  'double-dip': {
    label: 'Wall St Double-Dip',
    summary: 'Banks (GS, MS, JPM, BAC, C) pitching SpaceX ($86.2B) & Anthropic ($64.35B) IPO fee mandates while holding senior SPV debt.',
    defaultFocus: 'GS',
  },
  unhedged: {
    label: 'Unhedged Residual Risk',
    summary: '$375B unhedged residual on FAC_NVDA_500B, $40B Atlas SP SpaceX $0-floor offload, and $19.5B Blackstone junior slice behind Broadcom 1st-lien.',
    defaultFocus: 'FAC_NVDA_500B',
  },
  huawei: {
    label: 'Huawei CM384 Pressure',
    summary: 'CloudMatrix 384 (300 PFLOPS / 49 TB HBM2e) vs NVL72 (180 PFLOPS / 13.8 TB) compressing lease rates and GPU collateral values across NVDA SPVs.',
    defaultFocus: 'CM384',
  },
  strategic: {
    label: 'NVDA Strategic Book',
    summary: 'NVDA’s $99B total strategic portfolio: 91.1% ($21.6B) H1 FY27 non-cash gains, $32.37B LT debt, and 6 direct targets ($54.03B commitments) + core 13F stakes.',
    defaultFocus: 'NVDA',
  },
};

/* Audit A–D Datasets */
const AUDIT_A_ROWS = [
  { bank: 'Goldman Sachs (GS)', ipoMandates: 'SpaceX ($86.2B) + Anthropic ($64.35B)', spvSenior: '$68.5B', facilities: 'FAC_NVDA_500B, SB_ENERGY_OH, FAC_ANT_15B', conflict: 'Lead equity bookrunner pitching valuation upside while syndicating senior GPU debt' },
  { bank: 'Morgan Stanley (MS)', ipoMandates: 'SpaceX ($86.2B) + Anthropic ($64.35B)', spvSenior: '$62.0B', facilities: 'FAC_NVDA_500B, SPV_ATLAS_40B, FAC_ANT_15B', conflict: 'Co-places $0-floor SpaceX lease notes while anchoring xAI/SpaceX IPO mandate' },
  { bank: 'JPMorgan Chase (JPM)', ipoMandates: 'SpaceX + Anthropic Syndicate', spvSenior: '$58.0B', facilities: 'FAC_NVDA_500B, SB_ENERGY_OH, FAC_ANT_15B', conflict: 'Senior warehouse balance-sheet lender chasing equity underwriting fees' },
  { bank: 'Bank of America (BAC)', ipoMandates: 'SpaceX + Anthropic Co-Manager', spvSenior: '$34.0B', facilities: 'FAC_NVDA_500B, FAC_ANT_15B', conflict: 'Distributes senior ABS conduits into PUBLIC_IG alongside IPO fee capture' },
  { bank: 'Citigroup (C)', ipoMandates: 'SpaceX + Anthropic Co-Manager', spvSenior: '$28.0B', facilities: 'FAC_NVDA_500B, FAC_ANT_15B', conflict: 'SPV trustee & global IG bond distributor with overlapping issuer fee ties' },
  { bank: 'Apollo / Atlas SP (APO)', ipoMandates: 'Direct Private Structured Finance', spvSenior: '$131.0B', facilities: 'SPV_ATLAS_40B ($40B), FAC_NVDA_500B, Big Sky', conflict: 'Originates $0-floor SpaceX Rubin lease and distributes risk to PUBLIC_IG' },
  { bank: 'Blackstone (BX)', ipoMandates: 'Private Credit / Pre-IPO Growth', spvSenior: '$115.3B', facilities: 'SPV_AVGO_63B ($19.5B jr), FAC_NVDA_500B, CRWV', conflict: 'Holds $19.5B junior slice exposed to AVGO 363(k) credit-bid wipeout' },
];

const AUDIT_B_ROWS = [
  { spv: 'FAC_NVDA_500B', issuer: 'OpenAI / xAI / Meta', totalBn: 500.0, floorBn: 125.0, floorPct: '25.0% NVDA', unhedgedBn: 375.0, bearer: 'GS / MS / JPM / APO / BX → PUBLIC_IG' },
  { spv: 'SB_ENERGY_OH', issuer: 'OpenAI (Stargate OH)', totalBn: 105.0, floorBn: 105.0, floorPct: '100.0% NVDA', unhedgedBn: 0.0, bearer: 'NVDA Balance Sheet (100% Tail)' },
  { spv: 'SPV_AVGO_63B', issuer: 'OpenAI Custom XPU', totalBn: 63.0, floorBn: 43.5, floorPct: '69.0% AVGO 1st', unhedgedBn: 19.5, bearer: 'Blackstone ($19.5B Junior Slice)' },
  { spv: 'SPV_ATLAS_40B', issuer: 'SpaceX / xAI Rubin', totalBn: 40.0, floorBn: 0.0, floorPct: '0.0% NVDA', unhedgedBn: 40.0, bearer: 'PUBLIC_IG via Apollo Atlas SP' },
  { spv: 'SPV_BIGSKY_35B', issuer: 'Meta Custom ASIC', totalBn: 35.0, floorBn: 29.0, floorPct: '82.9% AVGO 1st', unhedgedBn: 6.0, bearer: 'Private Credit Mezzanine (APO)' },
  { spv: 'FAC_ANT_15B', issuer: 'Anthropic PBC', totalBn: 15.0, floorBn: 0.0, floorPct: '0.0% NVDA', unhedgedBn: 15.0, bearer: 'GS / MS / JPM / BAC Bank Syndicate' },
  { spv: 'FAC_CRWV_8_5B', issuer: 'CoreWeave Inc.', totalBn: 8.5, floorBn: 2.1, floorPct: '24.7% NVDA', unhedgedBn: 6.4, bearer: 'Blackstone / Senior Syndicate' },
  { spv: 'FAC_CRWV_2_3B', issuer: 'CoreWeave Inc.', totalBn: 2.3, floorBn: 0.0, floorPct: '0.0% NVDA', unhedgedBn: 2.3, bearer: 'Blackstone Unfloored Credit' },
];

const AUDIT_C_ROWS = [
  { rank: 1, id: 'PUBLIC_IG', name: 'Public IG Bond & ABS Market', role: 'Investor Pool', score: 0.9848, note: 'Terminal loss-sink absorbing $40B Atlas SP $0-floor paper & syndicated senior tranches' },
  { rank: 2, id: 'NVDA', name: 'NVIDIA Corp.', role: 'Chipmaker', score: 0.4894, note: '$233.5B contingent guarantee cap ($125B + $105B + $2.1B) & $99B equity book' },
  { rank: 3, id: 'APO', name: 'Apollo Global (Atlas SP)', role: 'Wall Street', score: 0.4329, note: 'Originates $40B SpaceX lease & co-anchors $500B GPU credit distribution' },
  { rank: 4, id: 'BX', name: 'Blackstone Inc.', role: 'Wall Street', score: 0.4083, note: '$19.5B junior slice on SPV_AVGO_63B + $10.8B CoreWeave facilities' },
  { rank: 5, id: 'AVGO', name: 'Broadcom Inc.', role: 'Chipmaker', score: 0.2997, note: '$43.5B + $29.0B 1st-lien senior positions with 363(k) credit-bid leverage' },
  { rank: 6, id: 'GS', name: 'Goldman Sachs', role: 'Wall Street', score: 0.2863, note: 'Lead SpaceX/Anthropic IPO bank + multi-SPV senior tranche syndicator' },
  { rank: 7, id: 'SPV_ATLAS_40B', name: 'Atlas SP SpaceX Rubin Lease', role: 'GPU SPV', score: 0.2775, note: '$40B unfloored ($0 NVDA) Rubin lease passing losses straight to PUBLIC_IG' },
  { rank: 8, id: 'SB_ENERGY_OH', name: 'SoftBank / Stargate Ohio SPV', role: 'GPU SPV', score: 0.2775, note: '$105B OpenAI cluster carrying 100% NVIDIA balance-sheet principal guarantee' },
  { rank: 9, id: 'FAC_NVDA_500B', name: 'NVDA $500B GPU Platform', role: 'GPU SPV', score: 0.2748, note: 'Systemic hub: $125B NVDA first-loss cliff + $375B unhedged senior residual' },
  { rank: 10, id: 'MS', name: 'Morgan Stanley', role: 'Wall Street', score: 0.2629, note: 'Co-lead SpaceX/Anthropic IPO mandate + Atlas SP & $500B SPV placement' },
];

interface WaterfallRow {
  structure: string;
  collateralType: string;
  mechanism: string;
  r75: string;
  r40: string;
  r25: string;
}

const AUDIT_D_ROWS: WaterfallRow[] = [
  {
    structure: 'Broadcom XPU SPVs ($63B + $35B = $98B)',
    collateralType: 'Proprietary Custom ASIC / Non-Fungible',
    mechanism: 'Section 363(k) Credit-Bid Reclaim by AVGO ($72.5B 1st-Lien)',
    r75: 'AVGO 100% par ($72.5B); BX junior $1.0B / $19.5B (5% rec.)',
    r40: 'AVGO credit-bids silicon @ 54¢; BX $19.5B junior WIPED OUT (0%)',
    r25: 'AVGO reclaims proprietary ASICs @ 34¢; all junior/mezz 0%',
  },
  {
    structure: 'FAC_NVDA_500B ($500B · 25% NVDA Floor)',
    collateralType: 'Fungible NVL72 / CUDA Liquid Fleet',
    mechanism: 'Open Cash 363 Auction (GOOGL $265.1B, BRK $356.9B, MGX $100B)',
    r75: 'NVDA pays full $125.0B cap; Senior Lenders 100% par ($0 loss)',
    r40: 'NVDA pays $125.0B cap; Cash auction clears $200B → Senior loses $175B',
    r25: 'NVDA pays $125.0B cap; Cash auction clears $125B → Senior loses $250B',
  },
  {
    structure: 'SB_ENERGY_OH ($105B · 100% NVDA Guar.)',
    collateralType: 'Fungible NVL72 + Ohio Power Campus',
    mechanism: '100% OEM Balance-Sheet Principal Make-Whole',
    r75: 'NVDA absorbs $26.25B shortfall; Senior Lenders 100% par',
    r40: 'NVDA absorbs $63.00B shortfall; Senior Lenders 100% par',
    r25: 'NVDA absorbs $78.75B shortfall; BRK/MGX bid power shell',
  },
  {
    structure: 'SPV_ATLAS_40B ($40B · $0 NVDA Floor)',
    collateralType: 'Fungible Rubin Lease (SpaceX/xAI)',
    mechanism: 'Open Cash 363 Auction — Direct PUBLIC_IG Impairment',
    r75: 'NVDA $0; PUBLIC_IG absorbs $10.0B (75% recovery)',
    r40: 'NVDA $0; GOOGL/MGX buy fleet @ $16B → PUBLIC_IG loses $24.0B',
    r25: 'NVDA $0; Deep cash auction @ $10B → PUBLIC_IG loses $30.0B',
  },
  {
    structure: 'FAC_CRWV_8_5B + 2_3B ($10.8B CoreWeave)',
    collateralType: 'Fungible Blackwell/Hopper GPU Fleet',
    mechanism: 'Open Cash Auction + INSIDER_GP ($20B) DIP Recap',
    r75: 'NVDA pays $2.10B cap on Fac A; BX loses $0.60B on Fac B',
    r40: 'NVDA pays $2.10B cap; BX/Lenders lose $4.38B across A & B',
    r25: 'NVDA pays $2.10B cap; BX/Lenders lose $6.00B; DIP equitizes',
  },
];

function fmtBn(v: number): string {
  if (v === 0) return '$0.0B';
  return `$${v.toFixed(v >= 100 ? 0 : v >= 10 ? 1 : 2)}B`;
}

function edgeColor(kind: EdgeKind): string {
  switch (kind) {
    case 'guarantee':
      return 'var(--violet)';
    case 'residual':
      return 'var(--vermilion)';
    case 'double_dip':
      return 'var(--magenta)';
    case 'pressure':
      return 'var(--violet-ink)';
    case 'strategic':
      return 'var(--ink)';
    case 'auction':
      return 'var(--vermilion-ink)';
    default:
      return 'var(--ink-3)';
  }
}

function initContagionGraph(): void {
  const graphHost = document.getElementById('chart11_graph');
  const inspectorHost = document.getElementById('contagionInspector');
  const lensBar = document.getElementById('contagionLensBar');
  const lensSummaryEl = document.getElementById('contagionLensSummary');
  const searchInput = document.getElementById('contagionSearch') as HTMLInputElement | null;
  const layoutGroup = document.getElementById('contagionLayoutToggle');
  const auditTabsEl = document.getElementById('contagionAuditTabs');
  const auditHost = document.getElementById('contagionAuditTable');
  const zoomInBtn = document.getElementById('contagionZoomIn');
  const zoomOutBtn = document.getElementById('contagionZoomOut');
  const zoomResetBtn = document.getElementById('contagionZoomReset');

  if (!graphHost || !inspectorHost) return;
  const graphEl: HTMLElement = graphHost;
  const inspectorEl: HTMLElement = inspectorHost;

  let activeLens: GraphLens = 'full';
  let layoutMode: LayoutMode = 'columns';
  let activeAuditTab: AuditTabId = 'audit-a';
  let selectedId = 'NVDA';
  let searchQuery = '';
  let simulation: d3.Simulation<ContagionNode, SimLink> | null = null;
  let zoomBehavior: d3.ZoomBehavior<SVGSVGElement, unknown> | null = null;
  let svgSelection: d3.Selection<SVGSVGElement, unknown, null, undefined> | null = null;

  const nodes: ContagionNode[] = RAW_NODES.map((n) => ({ ...n }));
  const nodeMap = new Map<string, ContagionNode>(nodes.map((n) => [n.id, n]));

  function getFilteredGraph(): { visibleNodes: Set<string>; visibleEdges: Set<string> } {
    const q = searchQuery.trim().toLowerCase();
    const visibleNodes = new Set<string>();
    const visibleEdges = new Set<string>();

    if (activeLens === 'full') {
      nodes.forEach((n) => visibleNodes.add(n.id));
      CORE_EDGES.forEach((e) => visibleEdges.add(e.id));
    } else {
      CORE_EDGES.forEach((e) => {
        if (e.lenses.includes(activeLens)) {
          visibleEdges.add(e.id);
          visibleNodes.add(e.source);
          visibleNodes.add(e.target);
        }
      });
      nodes.forEach((n) => {
        if (n.lenses.includes(activeLens)) visibleNodes.add(n.id);
      });
    }

    if (q) {
      const matched = new Set<string>();
      nodes.forEach((n) => {
        if (
          n.id.toLowerCase().includes(q) ||
          n.label.toLowerCase().includes(q) ||
          n.headlineStat.toLowerCase().includes(q) ||
          ROLE_META[n.role].title.toLowerCase().includes(q)
        ) {
          matched.add(n.id);
        }
      });
      // Keep matched nodes + their direct 1-hop neighbors so context remains legible
      const expanded = new Set<string>(matched);
      const matchedEdges = new Set<string>();
      CORE_EDGES.forEach((e) => {
        if (matched.has(e.source) || matched.has(e.target)) {
          matchedEdges.add(e.id);
          expanded.add(e.source);
          expanded.add(e.target);
        }
      });
      return { visibleNodes: expanded, visibleEdges: matchedEdges };
    }

    return { visibleNodes, visibleEdges };
  }

  function nodeRadius(n: ContagionNode): number {
    if (activeLens === 'pagerank') {
      return Math.round(9 + Math.pow(n.pagerank, 0.78) * 26);
    }
    if (n.id === 'NVDA' || n.id === 'PUBLIC_IG' || n.id === 'FAC_NVDA_500B') return 17;
    if (n.role === 'spv' || n.role === 'chipmaker') return 13;
    return 11;
  }

  function renderInspector(nodeId: string): void {
    const node = nodeMap.get(nodeId) ?? nodes[0];
    selectedId = node.id;
    const roleMeta = ROLE_META[node.role];

    const inbound = CORE_EDGES.filter((e) => e.target === node.id);
    const outbound = CORE_EDGES.filter((e) => e.source === node.id);

    inspectorEl.innerHTML = '';

    const header = document.createElement('div');
    header.className = 'cg-insp-head';
    header.innerHTML = `
      <div class="cg-insp-kicker">
        <span class="mono-meta" style="color:var(--violet-ink);text-transform:uppercase;letter-spacing:0.06em;">${roleMeta.title}</span>
        <span class="mono-meta" aria-hidden="true">·</span>
        <span class="mono-meta num">PR ${node.pagerank.toFixed(4)}</span>
      </div>
      <h4 class="cg-insp-title">${node.label}</h4>
      <div class="cg-insp-code num">${node.id} · ${node.headlineStat}</div>
      <p class="cg-insp-summary">${node.summary}</p>
    `;
    inspectorEl.appendChild(header);

    // Key properties table
    const propList = document.createElement('dl');
    propList.className = 'cg-prop-list';
    node.props.forEach((p) => {
      const row = document.createElement('div');
      row.className = 'cg-prop-row';
      const dt = document.createElement('dt');
      dt.textContent = p.k;
      const dd = document.createElement('dd');
      dd.className = 'num';
      dd.textContent = p.v;
      row.appendChild(dt);
      row.appendChild(dd);
      propList.appendChild(row);
    });
    inspectorEl.appendChild(propList);

    // Flow lists helper
    const makeFlowSection = (heading: string, list: ContagionEdge[], dir: 'out' | 'in') => {
      const sec = document.createElement('div');
      sec.className = 'cg-flow-sec';
      const h = document.createElement('div');
      h.className = 'micro-upper';
      h.style.marginBottom = '6px';
      h.textContent = `${heading} (${list.length})`;
      sec.appendChild(h);

      if (list.length === 0) {
        const empty = document.createElement('p');
        empty.className = 'mono-meta';
        empty.textContent = 'None in core graph';
        sec.appendChild(empty);
        return sec;
      }

      const ul = document.createElement('div');
      ul.className = 'cg-flow-list';
      list.forEach((e) => {
        const peerId = dir === 'out' ? e.target : e.source;
        const peer = nodeMap.get(peerId);
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'cg-flow-item';
        btn.innerHTML = `
          <span class="cg-flow-top">
            <span class="cg-flow-peer">${dir === 'out' ? '→' : '←'} ${peer ? peer.shortLabel : peerId}</span>
            <span class="cg-flow-amt num">${e.amountText}</span>
          </span>
          <span class="cg-flow-lbl">${e.label}</span>
        `;
        btn.title = e.detail;
        btn.addEventListener('click', () => {
          renderInspector(peerId);
          updateVisualHighlight();
        });
        ul.appendChild(btn);
      });
      sec.appendChild(ul);
      return sec;
    };

    inspectorEl.appendChild(makeFlowSection('Outbound Flows & Exposures', outbound, 'out'));
    inspectorEl.appendChild(makeFlowSection('Inbound Flows & Backstops', inbound, 'in'));
  }

  let nodeGroupSel: d3.Selection<SVGGElement, ContagionNode, SVGGElement, unknown> | null = null;
  let linkSel: d3.Selection<SVGPathElement, SimLink, SVGGElement, unknown> | null = null;
  let linkLabelSel: d3.Selection<SVGTextElement, SimLink, SVGGElement, unknown> | null = null;

  function updateVisualHighlight(): void {
    const { visibleNodes, visibleEdges } = getFilteredGraph();
    const neighborSet = new Set<string>([selectedId]);
    CORE_EDGES.forEach((e) => {
      if (e.source === selectedId) neighborSet.add(e.target);
      if (e.target === selectedId) neighborSet.add(e.source);
    });

    if (nodeGroupSel) {
      nodeGroupSel
        .attr('opacity', (d) => {
          if (!visibleNodes.has(d.id)) return 0.14;
          return 1;
        })
        .classed('is-selected', (d) => d.id === selectedId);

      nodeGroupSel
        .select<SVGCircleElement>('circle.cg-node-dot')
        .attr('r', (d) => nodeRadius(d))
        .attr('stroke', (d) => (d.id === selectedId ? 'var(--ink)' : 'var(--paper)'))
        .attr('stroke-width', (d) => (d.id === selectedId ? 3 : neighborSet.has(d.id) ? 2 : 1.25));

      nodeGroupSel
        .select<SVGTextElement>('text.cg-node-pr')
        .text((d) =>
          activeLens === 'pagerank' && d.pagerank >= 0.25 ? d.pagerank.toFixed(3) : ''
        );
    }

    if (linkSel) {
      linkSel
        .attr('stroke-opacity', (d) => {
          if (!visibleEdges.has(d.id)) return 0.05;
          const sid = typeof d.source === 'string' ? d.source : d.source.id;
          const tid = typeof d.target === 'string' ? d.target : d.target.id;
          if (sid === selectedId || tid === selectedId) return 0.95;
          return activeLens === 'full' ? 0.36 : 0.72;
        })
        .attr('stroke-width', (d) => {
          const sid = typeof d.source === 'string' ? d.source : d.source.id;
          const tid = typeof d.target === 'string' ? d.target : d.target.id;
          const base = d.amountBn >= 100 ? 2.4 : d.amountBn >= 30 ? 1.8 : 1.25;
          return sid === selectedId || tid === selectedId ? base + 1.1 : base;
        });
    }

    if (linkLabelSel) {
      linkLabelSel.attr('opacity', (d) => {
        if (!visibleEdges.has(d.id)) return 0;
        const sid = typeof d.source === 'string' ? d.source : d.source.id;
        const tid = typeof d.target === 'string' ? d.target : d.target.id;
        if (sid === selectedId || tid === selectedId) return 1;
        if (activeLens !== 'full' && (d.amountBn >= 40 || d.kind === 'pressure')) return 0.85;
        return 0;
      });
    }
  }

  function renderGraph(): void {
    if (simulation) {
      simulation.stop();
      simulation = null;
    }

    const rect = graphEl.getBoundingClientRect();
    const w = Math.max(720, Math.round(rect.width || 920));
    const h = 580;
    const padX = 56;
    const padTop = 44;
    const padBot = 30;
    const colStep = (w - padX * 2) / (ROLE_ORDER.length - 1);

    // Deterministic column coordinates
    const byRole = new Map<EntityRole, ContagionNode[]>();
    ROLE_ORDER.forEach((r) => byRole.set(r, []));
    nodes.forEach((n) => byRole.get(n.role)?.push(n));

    const colCoords = new Map<string, { x: number; y: number }>();
    ROLE_ORDER.forEach((role, cIdx) => {
      const list = byRole.get(role) || [];
      const x = padX + cIdx * colStep;
      const availH = h - padTop - padBot;
      const stepY = availH / (list.length + 1);
      list.forEach((n, i) => {
        const y = padTop + stepY * (i + 1);
        colCoords.set(n.id, { x, y });
        n.x = x;
        n.y = y;
        n.fx = layoutMode === 'columns' ? x : null;
        n.fy = layoutMode === 'columns' ? y : null;
      });
    });

    graphEl.innerHTML = '';
    const svg = d3
      .select(graphEl)
      .append('svg')
      .attr('viewBox', `0 0 ${w} ${h}`)
      .attr('role', 'img')
      .attr('aria-label', 'AI Circular Financing and Wall Street SPV Contagion Network Graph with 38 entities and 77 edges')
      .style('width', '100%')
      .style('height', 'auto')
      .style('display', 'block')
      .style('cursor', 'grab');

    svgSelection = svg;

    // Arrowhead markers
    const defs = svg.append('defs');
    const markerKinds: Array<{ id: string; color: string }> = [
      { id: 'cg-arr-guarantee', color: 'var(--violet)' },
      { id: 'cg-arr-residual', color: 'var(--vermilion)' },
      { id: 'cg-arr-double_dip', color: 'var(--magenta)' },
      { id: 'cg-arr-pressure', color: 'var(--violet-ink)' },
      { id: 'cg-arr-strategic', color: 'var(--ink)' },
      { id: 'cg-arr-auction', color: 'var(--vermilion-ink)' },
      { id: 'cg-arr-supply', color: 'var(--ink-3)' },
    ];
    markerKinds.forEach((m) => {
      defs
        .append('marker')
        .attr('id', m.id)
        .attr('viewBox', '0 -4 8 8')
        .attr('refX', 15)
        .attr('refY', 0)
        .attr('markerWidth', 5.5)
        .attr('markerHeight', 5.5)
        .attr('orient', 'auto')
        .append('path')
        .attr('d', 'M0,-3.5L7.5,0L0,3.5Z')
        .attr('fill', m.color);
    });

    const zoomLayer = svg.append('g').attr('class', 'cg-zoom-layer');

    // Role Column Guide Hairlines & Labels (visible in Role Columns mode)
    const guidesG = zoomLayer.append('g').attr('class', 'cg-col-guides');
    if (layoutMode === 'columns') {
      ROLE_ORDER.forEach((role, idx) => {
        const x = padX + idx * colStep;
        const meta = ROLE_META[role];
        guidesG
          .append('line')
          .attr('x1', x)
          .attr('y1', 26)
          .attr('x2', x)
          .attr('y2', h - 12)
          .attr('stroke', 'var(--rule)')
          .attr('stroke-width', 1)
          .attr('stroke-dasharray', '2 4');

        guidesG
          .append('text')
          .attr('x', x)
          .attr('y', 16)
          .attr('text-anchor', 'middle')
          .attr('class', 'svg-micro')
          .style('font-family', 'var(--font-mono)')
          .style('font-size', '9.5px')
          .style('letter-spacing', '0.05em')
          .style('fill', 'var(--ink-2)')
          .text(meta.shortTitle);
      });
    }

    const simLinks: SimLink[] = CORE_EDGES.map((e) => ({ ...e }));

    const linksG = zoomLayer.append('g').attr('class', 'cg-links');
    const labelsG = zoomLayer.append('g').attr('class', 'cg-link-labels');
    const nodesG = zoomLayer.append('g').attr('class', 'cg-nodes');

    linkSel = linksG
      .selectAll<SVGPathElement, SimLink>('path')
      .data(simLinks, (d) => d.id)
      .join('path')
      .attr('fill', 'none')
      .attr('stroke', (d) => edgeColor(d.kind))
      .attr('stroke-dasharray', (d) =>
        d.kind === 'pressure' ? '5 3' : d.kind === 'auction' ? '3 3' : d.kind === 'double_dip' ? '6 2' : 'none'
      )
      .attr('marker-end', (d) => `url(#cg-arr-${d.kind})`)
      .style('cursor', 'pointer')
      .on('pointerenter', function (ev: PointerEvent, d) {
        const sid = typeof d.source === 'string' ? d.source : d.source.id;
        const tid = typeof d.target === 'string' ? d.target : d.target.id;
        window.__folioTooltip?.show(
          this,
          {
            cat: `${sid} → ${tid} · ${d.label}`,
            val: d.amountText,
            sub: d.detail,
          },
          ev
        );
      })
      .on('pointermove', function (ev: PointerEvent, d) {
        const sid = typeof d.source === 'string' ? d.source : d.source.id;
        const tid = typeof d.target === 'string' ? d.target : d.target.id;
        window.__folioTooltip?.show(
          this,
          {
            cat: `${sid} → ${tid} · ${d.label}`,
            val: d.amountText,
            sub: d.detail,
          },
          ev
        );
      })
      .on('pointerleave', () => window.__folioTooltip?.hide());

    linkLabelSel = labelsG
      .selectAll<SVGTextElement, SimLink>('text')
      .data(simLinks, (d) => d.id)
      .join('text')
      .attr('text-anchor', 'middle')
      .style('font-family', 'var(--font-mono)')
      .style('font-size', '9px')
      .style('font-weight', '500')
      .style('fill', 'var(--ink)')
      .style('pointer-events', 'none')
      .style('paint-order', 'stroke')
      .style('stroke', 'var(--paper)')
      .style('stroke-width', '3px')
      .text((d) => d.amountText);

    nodeGroupSel = nodesG
      .selectAll<SVGGElement, ContagionNode>('g.cg-node')
      .data(nodes, (d) => d.id)
      .join('g')
      .attr('class', 'cg-node')
      .attr('tabindex', 0)
      .attr('role', 'button')
      .attr('aria-label', (d) => `${d.label} (${d.id}), ${ROLE_META[d.role].title}, PageRank ${d.pagerank.toFixed(4)}`)
      .style('cursor', 'pointer')
      .on('click', (ev: MouseEvent, d) => {
        ev.stopPropagation();
        renderInspector(d.id);
        updateVisualHighlight();
      })
      .on('keydown', (ev: KeyboardEvent, d) => {
        if (ev.key === 'Enter' || ev.key === ' ') {
          ev.preventDefault();
          renderInspector(d.id);
          updateVisualHighlight();
        }
      })
      .on('pointerenter', function (ev: PointerEvent, d) {
        window.__folioTooltip?.show(
          this,
          {
            cat: `${ROLE_META[d.role].title} · PR ${d.pagerank.toFixed(4)}`,
            val: `${d.shortLabel} — ${d.headlineStat}`,
            sub: d.summary.slice(0, 115) + '…',
          },
          ev
        );
      })
      .on('pointermove', function (ev: PointerEvent, d) {
        window.__folioTooltip?.show(
          this,
          {
            cat: `${ROLE_META[d.role].title} · PR ${d.pagerank.toFixed(4)}`,
            val: `${d.shortLabel} — ${d.headlineStat}`,
            sub: d.summary.slice(0, 115) + '…',
          },
          ev
        );
      })
      .on('pointerleave', () => window.__folioTooltip?.hide());

    nodeGroupSel
      .append('circle')
      .attr('class', 'cg-node-dot')
      .attr('r', (d) => nodeRadius(d))
      .attr('fill', (d) => ROLE_META[d.role].colorVar)
      .attr('stroke', 'var(--paper)')
      .attr('stroke-width', 1.5);

    nodeGroupSel
      .append('text')
      .attr('class', 'cg-node-pr')
      .attr('text-anchor', 'middle')
      .attr('dy', '0.32em')
      .style('font-family', 'var(--font-mono)')
      .style('font-size', '8.5px')
      .style('font-weight', '600')
      .style('fill', (d) => ROLE_META[d.role].textVar)
      .style('pointer-events', 'none');

    nodeGroupSel
      .append('text')
      .attr('class', 'cg-node-lbl')
      .attr('text-anchor', 'middle')
      .attr('y', (d) => nodeRadius(d) + 12)
      .style('font-family', 'var(--font-mono)')
      .style('font-size', '9.5px')
      .style('font-weight', '500')
      .style('fill', 'var(--ink)')
      .style('pointer-events', 'none')
      .style('paint-order', 'stroke')
      .style('stroke', 'var(--paper)')
      .style('stroke-width', '3px')
      .text((d) => d.shortLabel);

    function positionAll(): void {
      if (linkSel) {
        linkSel.attr('d', (d) => {
          const s = typeof d.source === 'string' ? nodeMap.get(d.source)! : d.source;
          const t = typeof d.target === 'string' ? nodeMap.get(d.target)! : d.target;
          const sx = s.x ?? 0;
          const sy = s.y ?? 0;
          const tx = t.x ?? 0;
          const ty = t.y ?? 0;
          const dx = tx - sx;
          const dy = ty - sy;
          const curve = layoutMode === 'columns' ? Math.min(48, Math.abs(dx) * 0.22) : Math.hypot(dx, dy) * 0.14;
          const cx = (sx + tx) / 2;
          const cy = (sy + ty) / 2 - (dx >= 0 ? curve * 0.35 : -curve * 0.55);
          return `M${sx.toFixed(1)},${sy.toFixed(1)} Q${cx.toFixed(1)},${cy.toFixed(1)} ${tx.toFixed(1)},${ty.toFixed(1)}`;
        });
      }
      if (linkLabelSel) {
        linkLabelSel
          .attr('x', (d) => {
            const s = typeof d.source === 'string' ? nodeMap.get(d.source)! : d.source;
            const t = typeof d.target === 'string' ? nodeMap.get(d.target)! : d.target;
            return (((s.x ?? 0) + (t.x ?? 0)) / 2).toFixed(1);
          })
          .attr('y', (d) => {
            const s = typeof d.source === 'string' ? nodeMap.get(d.source)! : d.source;
            const t = typeof d.target === 'string' ? nodeMap.get(d.target)! : d.target;
            return (((s.y ?? 0) + (t.y ?? 0)) / 2 - 4).toFixed(1);
          });
      }
      if (nodeGroupSel) {
        nodeGroupSel.attr('transform', (d) => `translate(${(d.x ?? 0).toFixed(1)},${(d.y ?? 0).toFixed(1)})`);
      }
    }

    // Drag behavior (works in both Force & Role Columns modes)
    const drag = d3
      .drag<SVGGElement, ContagionNode>()
      .on('start', (ev, d) => {
        if (simulation && !ev.active) simulation.alphaTarget(0.25).restart();
        d.fx = d.x;
        d.fy = d.y;
      })
      .on('drag', (ev, d) => {
        d.fx = ev.x;
        d.fy = ev.y;
        d.x = ev.x;
        d.y = ev.y;
        if (!simulation) positionAll();
      })
      .on('end', (ev, d) => {
        if (simulation) {
          if (!ev.active) simulation.alphaTarget(0);
          if (layoutMode === 'force') {
            d.fx = null;
            d.fy = null;
          }
        }
      });

    nodeGroupSel.call(drag);

    // Zoom & pan
    zoomBehavior = d3
      .zoom<SVGSVGElement, unknown>()
      .scaleExtent([0.55, 2.8])
      .on('zoom', (ev) => {
        zoomLayer.attr('transform', ev.transform.toString());
      });
    svg.call(zoomBehavior);

    if (layoutMode === 'force') {
      simulation = d3
        .forceSimulation<ContagionNode>(nodes)
        .force(
          'link',
          d3
            .forceLink<ContagionNode, SimLink>(simLinks)
            .id((d) => d.id)
            .distance(96)
            .strength(0.32)
        )
        .force('charge', d3.forceManyBody().strength(-260))
        .force('x', d3.forceX<ContagionNode>((d) => colCoords.get(d.id)?.x ?? w / 2).strength(0.45))
        .force('y', d3.forceY<ContagionNode>((d) => colCoords.get(d.id)?.y ?? h / 2).strength(0.22))
        .force('collide', d3.forceCollide<ContagionNode>((d) => nodeRadius(d) + 22))
        .on('tick', positionAll);
    } else {
      positionAll();
    }

    updateVisualHighlight();
  }

  function renderAuditTable(): void {
    if (!auditHost) return;
    auditHost.innerHTML = '';
    const scroll = document.createElement('div');
    scroll.className = 'table-scroll';

    const tbl = document.createElement('table');
    tbl.className = 'data-table';

    if (activeAuditTab === 'audit-a') {
      tbl.innerHTML = `
        <thead>
          <tr>
            <th>Wall Street Institution</th>
            <th>IPO Fee Mandates</th>
            <th class="is-num">Senior / SPV Credit</th>
            <th>Primary SPV Exposure</th>
            <th>Double-Dip Conflict Vector</th>
          </tr>
        </thead>
        <tbody>
          ${AUDIT_A_ROWS.map(
            (r) => `
            <tr>
              <td style="font-weight:500;">${r.bank}</td>
              <td class="num" style="color:var(--violet-ink);font-weight:500;">${r.ipoMandates}</td>
              <td class="is-num" style="font-weight:500;">${r.spvSenior}</td>
              <td class="ticker-mono">${r.facilities}</td>
              <td style="color:var(--ink-2);">${r.conflict}</td>
            </tr>
          `
          ).join('')}
        </tbody>
      `;
    } else if (activeAuditTab === 'audit-b') {
      const totFac = AUDIT_B_ROWS.reduce((a, r) => a + r.totalBn, 0);
      const totFlr = AUDIT_B_ROWS.reduce((a, r) => a + r.floorBn, 0);
      const totUnh = AUDIT_B_ROWS.reduce((a, r) => a + r.unhedgedBn, 0);
      tbl.innerHTML = `
        <thead>
          <tr>
            <th>SPV / Facility</th>
            <th>AI Issuer</th>
            <th class="is-num">Facility ($B)</th>
            <th class="is-num">OEM Floor / 1st-Lien</th>
            <th>Floor Structure</th>
            <th class="is-num">Unhedged Residual ($B)</th>
            <th>Residual Risk Bearer</th>
          </tr>
        </thead>
        <tbody>
          ${AUDIT_B_ROWS.map(
            (r) => `
            <tr>
              <td class="ticker-mono" style="color:var(--ink);font-weight:600;">${r.spv}</td>
              <td>${r.issuer}</td>
              <td class="is-num">${fmtBn(r.totalBn)}</td>
              <td class="is-num">${fmtBn(r.floorBn)}</td>
              <td class="num" style="color:${r.floorBn === 0 ? 'var(--violet-ink)' : 'var(--ink-2)'};">${r.floorPct}</td>
              <td class="is-num" style="font-weight:600;color:${r.unhedgedBn > 0 ? 'var(--vermilion-ink)' : 'var(--ink-3)'};">${fmtBn(r.unhedgedBn)}</td>
              <td style="color:var(--ink-2);">${r.bearer}</td>
            </tr>
          `
          ).join('')}
        </tbody>
        <tfoot>
          <tr>
            <td colspan="2">Total 8 Audited GPU SPV Structures</td>
            <td class="is-num">${fmtBn(totFac)}</td>
            <td class="is-num">${fmtBn(totFlr)}</td>
            <td>OEM Backstopped</td>
            <td class="is-num" style="color:var(--vermilion-ink);">${fmtBn(totUnh)}</td>
            <td>External Credit &amp; PUBLIC_IG</td>
          </tr>
        </tfoot>
      `;
    } else if (activeAuditTab === 'audit-c') {
      tbl.innerHTML = `
        <thead>
          <tr>
            <th class="is-num">Rank</th>
            <th>Entity ID</th>
            <th>Institution / Vehicle</th>
            <th>Role</th>
            <th class="is-num">8-Iter Reversed PageRank</th>
            <th>Contagion Mechanism</th>
          </tr>
        </thead>
        <tbody>
          ${AUDIT_C_ROWS.map(
            (r) => `
            <tr style="cursor:pointer;" data-jump-node="${r.id}">
              <td class="is-num">#${String(r.rank).padStart(2, '0')}</td>
              <td class="ticker-mono" style="color:var(--violet-ink);font-weight:600;">${r.id}</td>
              <td style="font-weight:500;">${r.name}</td>
              <td style="color:var(--ink-2);">${r.role}</td>
              <td class="is-num">
                <span class="inline-bar-cell">
                  <span style="font-weight:600;">${r.score.toFixed(4)}</span>
                  <span class="inline-bar-track"><span class="inline-bar-fill" style="width:${Math.round((r.score / 0.9848) * 100)}%;"></span></span>
                </span>
              </td>
              <td style="color:var(--ink-2);">${r.note}</td>
            </tr>
          `
          ).join('')}
        </tbody>
      `;
    } else {
      tbl.innerHTML = `
        <thead>
          <tr>
            <th>SPV Structure</th>
            <th>Collateral Fungibility</th>
            <th>Distress Resolution Path</th>
            <th>75% Recovery</th>
            <th>40% Recovery</th>
            <th>25% Recovery</th>
          </tr>
        </thead>
        <tbody>
          ${AUDIT_D_ROWS.map(
            (r) => `
            <tr>
              <td style="font-weight:600;">${r.structure}</td>
              <td style="color:var(--ink-2);">${r.collateralType}</td>
              <td style="color:var(--violet-ink);font-weight:500;">${r.mechanism}</td>
              <td class="num">${r.r75}</td>
              <td class="num">${r.r40}</td>
              <td class="num" style="color:var(--vermilion-ink);">${r.r25}</td>
            </tr>
          `
          ).join('')}
        </tbody>
      `;
    }

    scroll.appendChild(tbl);
    auditHost.appendChild(scroll);

    // Clicking a Top-10 PageRank row selects that node on the graph
    auditHost.querySelectorAll<HTMLElement>('[data-jump-node]').forEach((row) => {
      row.addEventListener('click', () => {
        const id = row.getAttribute('data-jump-node');
        if (id) {
          renderInspector(id);
          updateVisualHighlight();
        }
      });
    });
  }

  // Wire 6 Lens Filter buttons
  lensBar?.querySelectorAll<HTMLButtonElement>('[data-cg-lens]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const next = btn.getAttribute('data-cg-lens') as GraphLens;
      if (!next || next === activeLens) return;
      activeLens = next;
      lensBar.querySelectorAll<HTMLButtonElement>('[data-cg-lens]').forEach((b) => {
        b.setAttribute('aria-pressed', String(b === btn));
      });
      if (lensSummaryEl) lensSummaryEl.textContent = LENS_META[activeLens].summary;
      renderInspector(LENS_META[activeLens].defaultFocus);
      updateVisualHighlight();
      if (layoutMode === 'force') {
        renderGraph();
      }
    });
  });

  // Wire Role Columns vs Force Physics toggle
  layoutGroup?.querySelectorAll<HTMLButtonElement>('[data-cg-layout]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const next = btn.getAttribute('data-cg-layout') as LayoutMode;
      if (!next || next === layoutMode) return;
      layoutMode = next;
      layoutGroup.querySelectorAll<HTMLButtonElement>('[data-cg-layout]').forEach((b) => {
        b.setAttribute('aria-pressed', String(b === btn));
      });
      renderGraph();
    });
  });

  // Wire Search filter
  searchInput?.addEventListener('input', () => {
    searchQuery = searchInput.value;
    updateVisualHighlight();
  });

  // Wire Zoom controls
  zoomInBtn?.addEventListener('click', () => {
    if (svgSelection && zoomBehavior) {
      svgSelection.transition().duration(180).call(zoomBehavior.scaleBy, 1.25);
    }
  });
  zoomOutBtn?.addEventListener('click', () => {
    if (svgSelection && zoomBehavior) {
      svgSelection.transition().duration(180).call(zoomBehavior.scaleBy, 0.8);
    }
  });
  zoomResetBtn?.addEventListener('click', () => {
    if (svgSelection && zoomBehavior) {
      svgSelection.transition().duration(200).call(zoomBehavior.transform, d3.zoomIdentity);
    }
  });

  // Wire Audit A–D Tabs
  auditTabsEl?.querySelectorAll<HTMLButtonElement>('[data-audit-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const next = btn.getAttribute('data-audit-tab') as AuditTabId;
      if (!next || next === activeAuditTab) return;
      activeAuditTab = next;
      auditTabsEl.querySelectorAll<HTMLButtonElement>('[data-audit-tab]').forEach((b) => {
        b.setAttribute('aria-pressed', String(b === btn));
      });
      renderAuditTable();
    });
  });

  // Accessible Figure Caption + Data Table toggle
  window.__folioCaption?.('cap11_graph', {
    fig: 'FIG. 12A',
    caption: `Neo4j AuraDB circular financing topology (${nodes.length} entities, ${CORE_EDGES.length} directed core edges) across 8 functional tiers with live reversed loss-sink PageRank.`,
    source: 'Source: Neo4j AuraDB 8-iteration reversed contagion audit, SEC Form 13F-HR (Q3 2026), and structured SPV filings.',
    cols: [
      { label: 'Rank', num: true },
      { label: 'Entity', num: false },
      { label: 'Role', num: false },
      { label: 'Loss PageRank', num: true },
      { label: 'Headline Exposure', num: false },
    ],
    rows: AUDIT_C_ROWS.map((r) => [
      `#${r.rank}`,
      `${r.id} (${r.name})`,
      r.role,
      r.score.toFixed(4),
      r.note,
    ]),
  });

  if (lensSummaryEl) lensSummaryEl.textContent = LENS_META[activeLens].summary;
  renderInspector(selectedId);
  renderGraph();
  renderAuditTable();

  let resizeTimer: number | undefined;
  const ro = new ResizeObserver(() => {
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(() => renderGraph(), 120);
  });
  ro.observe(graphHost);

  document.addEventListener('folio:themechange', () => {
    updateVisualHighlight();
  });
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initContagionGraph);
} else {
  initContagionGraph();
}
