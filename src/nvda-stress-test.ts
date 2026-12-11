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

interface Holding13F {
  ticker: string;
  name: string;
  valueBn: number;
  weightPct: number;
  q3Action: string;
}

interface SpvFacility {
  id: string;
  name: string;
  facilityBn: number;
  nvdaCapBn: number;
  capPctLabel: string;
  isFloored: boolean;
  externalBearer: string;
}

const PUBLIC_13F_HOLDINGS: Holding13F[] = [
  { ticker: 'SPCX', name: 'SpaceX / xAI', valueBn: 19.684, weightPct: 40.7, q3Action: '+6.3% shares' },
  { ticker: 'INTC', name: 'Intel Corp.', valueBn: 19.366, weightPct: 40.1, q3Action: '−25.0% trimmed' },
  { ticker: 'CRWV', name: 'CoreWeave Inc.', valueBn: 4.113, weightPct: 8.5, q3Action: '0.0% held' },
  { ticker: 'COHR', name: 'Coherent Corp.', valueBn: 2.243, weightPct: 4.6, q3Action: '0.0% held' },
  { ticker: 'SNPS', name: 'Synopsys Inc.', valueBn: 1.895, weightPct: 3.9, q3Action: '−9.7% trimmed' },
  { ticker: 'NOK', name: 'Nokia Corp.', valueBn: 0.739, weightPct: 1.5, q3Action: '−56.2% trimmed' },
  { ticker: 'NBIS', name: 'Nebius Group', valueBn: 0.276, weightPct: 0.6, q3Action: '0.0% held' },
  { ticker: 'GENB', name: 'Generate Bio', valueBn: 0.014, weightPct: 0.03, q3Action: '0.0% held' },
];

const PUBLIC_13F_TOTAL_BN = 48.33;
const FULL_PORTFOLIO_BN = 99.0;
const H1_NONCASH_GAINS_BN = 21.6;
const NVDA_SPOT_BASE = 166.19;
const PUT_WALL_STRIKE = 100.0;
const PUT_WALL_OI = 327622;

const NVDA_LINKED_SPVS: SpvFacility[] = [
  {
    id: 'FAC_NVDA_500B',
    name: 'NVDA $500B GPU Platform',
    facilityBn: 500.0,
    nvdaCapBn: 125.0,
    capPctLabel: '25.0% cap',
    isFloored: true,
    externalBearer: 'GS / MS / JPM / APO / BX → PUBLIC_IG',
  },
  {
    id: 'SB_ENERGY_OH',
    name: 'SoftBank / Stargate Ohio (OpenAI)',
    facilityBn: 105.0,
    nvdaCapBn: 105.0,
    capPctLabel: '100.0% cap',
    isFloored: true,
    externalBearer: 'Zero external loss (100% NVDA)',
  },
  {
    id: 'FAC_CRWV_8_5B',
    name: 'CoreWeave GPU Facility A',
    facilityBn: 8.5,
    nvdaCapBn: 2.1,
    capPctLabel: '24.7% cap',
    isFloored: true,
    externalBearer: 'Blackstone / Senior Syndicate',
  },
  {
    id: 'SPV_ATLAS_40B',
    name: 'Atlas SP SpaceX Rubin Lease',
    facilityBn: 40.0,
    nvdaCapBn: 0.0,
    capPctLabel: '0.0% ($0 floor)',
    isFloored: false,
    externalBearer: 'PUBLIC_IG Bond / ABS Market',
  },
  {
    id: 'FAC_ANT_15B',
    name: 'Anthropic Compute Facility',
    facilityBn: 15.0,
    nvdaCapBn: 0.0,
    capPctLabel: '0.0% ($0 floor)',
    isFloored: false,
    externalBearer: 'GS / MS / JPM / BAC Bank Syndicate',
  },
  {
    id: 'FAC_CRWV_2_3B',
    name: 'CoreWeave GPU Facility B',
    facilityBn: 2.3,
    nvdaCapBn: 0.0,
    capPctLabel: '0.0% ($0 floor)',
    isFloored: false,
    externalBearer: 'Blackstone Unfloored Credit',
  },
];

interface FacilityStressRow {
  spv: SpvFacility;
  grossLossBn: number;
  nvdaPayoutBn: number;
  lenderLossBn: number;
  capUtilPct: number;
}

function evalFacilityAt(spv: SpvFacility, ddPct: number): FacilityStressRow {
  const grossLossBn = spv.facilityBn * (ddPct / 100);
  const nvdaPayoutBn = Math.min(grossLossBn, spv.nvdaCapBn);
  const lenderLossBn = Math.max(0, grossLossBn - nvdaPayoutBn);
  const capUtilPct = spv.nvdaCapBn > 0 ? Math.min(100, (nvdaPayoutBn / spv.nvdaCapBn) * 100) : 0;
  return { spv, grossLossBn, nvdaPayoutBn, lenderLossBn, capUtilPct };
}

function evalAggregateAt(ddPct: number): {
  nvdaTotalBn: number;
  flooredLenderLossBn: number;
  zeroFloorLenderLossBn: number;
  allLenderLossBn: number;
} {
  let nvdaTotalBn = 0;
  let flooredLenderLossBn = 0;
  let zeroFloorLenderLossBn = 0;
  for (const spv of NVDA_LINKED_SPVS) {
    const r = evalFacilityAt(spv, ddPct);
    nvdaTotalBn += r.nvdaPayoutBn;
    if (spv.isFloored) flooredLenderLossBn += r.lenderLossBn;
    else zeroFloorLenderLossBn += r.lenderLossBn;
  }
  return {
    nvdaTotalBn,
    flooredLenderLossBn,
    zeroFloorLenderLossBn,
    allLenderLossBn: flooredLenderLossBn + zeroFloorLenderLossBn,
  };
}

function fmtUsdBn(v: number, signed = false): string {
  const abs = Math.abs(v);
  const prefix = signed ? (v < 0 ? '−$' : v > 0 ? '+$' : '$') : '$';
  const decimals = abs >= 100 ? 2 : abs >= 10 ? 2 : 2;
  return `${prefix}${abs.toFixed(decimals)}B`;
}

function initStressTest(): void {
  const slider = document.getElementById('stressDrawdownSlider') as HTMLInputElement | null;
  const readoutEl = document.getElementById('stressDrawdownVal');
  const presetGroup = document.getElementById('stressPresetGroup');

  const kpi13fEl = document.getElementById('stressKpi13f');
  const kpi13fSubEl = document.getElementById('stressKpi13fSub');
  const kpiFullEl = document.getElementById('stressKpiFull');
  const kpiFullSubEl = document.getElementById('stressKpiFullSub');
  const kpiSpotEl = document.getElementById('stressKpiSpot');
  const kpiSpotSubEl = document.getElementById('stressKpiSpotSub');
  const kpiGuarEl = document.getElementById('stressKpiGuar');
  const kpiGuarSubEl = document.getElementById('stressKpiGuarSub');

  const mtmChartHost = document.getElementById('chart12_mtm');
  const mtmTableHost = document.getElementById('stress13fTable');
  const cliffChartHost = document.getElementById('chart12_cliff');
  const spvTableHost = document.getElementById('stressSpvTable');
  const cliffCalloutEl = document.getElementById('stressCliffCallout');

  if (!slider || !mtmChartHost || !cliffChartHost) return;
  const mtmEl: HTMLElement = mtmChartHost;
  const cliffEl: HTMLElement = cliffChartHost;

  let ddPct = 24;

  function renderMtmSection(): void {
    const frac = ddPct / 100;
    const hit13f = PUBLIC_13F_TOTAL_BN * frac;
    const hitFull = FULL_PORTFOLIO_BN * frac;
    const erasedPct = (hitFull / H1_NONCASH_GAINS_BN) * 100;
    const warrantLow = 0.6 * (ddPct / 24);
    const warrantHigh = 0.8 * (ddPct / 24);
    const impliedSpot = NVDA_SPOT_BASE * (1 - frac);
    const distToWall = impliedSpot - PUT_WALL_STRIKE;
    const pctOfDropToWall = Math.min(100, Math.max(0, ((NVDA_SPOT_BASE - impliedSpot) / (NVDA_SPOT_BASE - PUT_WALL_STRIKE)) * 100));

    const agg = evalAggregateAt(ddPct);
    const fac500 = evalFacilityAt(NVDA_LINKED_SPVS[0], ddPct);
    const crwv85 = evalFacilityAt(NVDA_LINKED_SPVS[2], ddPct);

    if (readoutEl) readoutEl.textContent = `−${ddPct}%`;

    if (kpi13fEl) kpi13fEl.textContent = ddPct === 0 ? '$0.00B' : `−$${hit13f.toFixed(2)}B`;
    if (kpi13fSubEl) {
      kpi13fSubEl.textContent = `Public 13F book drops $${PUBLIC_13F_TOTAL_BN.toFixed(2)}B → $${(PUBLIC_13F_TOTAL_BN - hit13f).toFixed(2)}B (zero defaults required)`;
    }

    if (kpiFullEl) kpiFullEl.textContent = ddPct === 0 ? '$0.00B' : `−$${hitFull.toFixed(2)}B`;
    if (kpiFullSubEl) {
      kpiFullSubEl.textContent = `Erases ${erasedPct.toFixed(0)}% of H1 FY27 $21.6B non-cash gains + −$${warrantLow.toFixed(2)}B to −$${warrantHigh.toFixed(2)}B OTM warrant hit`;
    }

    if (kpiSpotEl) kpiSpotEl.textContent = `$${impliedSpot.toFixed(2)}`;
    if (kpiSpotSubEl) {
      kpiSpotSubEl.textContent =
        distToWall > 0
          ? `From $166.19 · ${pctOfDropToWall.toFixed(0)}% toward $100 put wall (${PUT_WALL_OI.toLocaleString()} OI · $${distToWall.toFixed(2)} buffer)`
          : `BREACHES $100 put wall (${PUT_WALL_OI.toLocaleString()} OI) by $${Math.abs(distToWall).toFixed(2)}/sh — dealer gamma cascade`;
    }

    if (kpiGuarEl) kpiGuarEl.textContent = `$${agg.nvdaTotalBn.toFixed(2)}B`;
    if (kpiGuarSubEl) {
      if (ddPct === 24) {
        kpiGuarSubEl.textContent = `PEAK NVDA PAIN: 96%–97% of 25% floor consumed · Senior lenders on 3 floored SPVs lose $0.00B`;
      } else if (ddPct < 25) {
        kpiGuarSubEl.textContent = `${fac500.capUtilPct.toFixed(0)}%–${crwv85.capUtilPct.toFixed(0)}% of 25% cap consumed · Senior lenders on 3 floored SPVs lose $0.00B`;
      } else {
        kpiGuarSubEl.textContent = `25% floor EXHAUSTED ($127.1B capped) · Floored senior lenders now lose $${agg.flooredLenderLossBn.toFixed(2)}B`;
      }
    }

    // D3 Visual: Immediate MTM Breakdown + $21.6B Non-Cash Gain Erase Line + NVDA Spot Track
    const rect = mtmEl.getBoundingClientRect();
    const w = Math.max(320, Math.round(rect.width || 560));
    const h = 305;
    const padL = 136;
    const padR = 68;

    mtmEl.innerHTML = '';
    const svg = d3
      .select(mtmEl)
      .append('svg')
      .attr('viewBox', `0 0 ${w} ${h}`)
      .attr('role', 'img')
      .attr('aria-label', `Immediate mark-to-market loss breakdown at minus ${ddPct} percent market drawdown`)
      .style('width', '100%')
      .style('height', 'auto')
      .style('display', 'block');

    // Top block: Portfolio MTM Losses vs $21.6B H1 Non-Cash Gain Threshold
    const maxBarVal = Math.max(30, Math.ceil((hitFull + warrantHigh) / 10) * 10 + 10);
    const xBar = d3.scaleLinear().domain([0, maxBarVal]).range([padL, w - padR]);

    const barRows = [
      { label: 'Full $99.0B Book MTM', val: hitFull, color: 'var(--violet)', note: `${erasedPct.toFixed(0)}% of H1 $21.6B non-cash gains` },
      { label: 'Public 13F ($48.33B)', val: hit13f, color: 'var(--vermilion)', note: '8 active SEC Form 13F equities' },
      { label: 'OTM Warrant Hit (mid)', val: (warrantLow + warrantHigh) / 2, color: 'var(--magenta)', note: `Range: −$${warrantLow.toFixed(2)}B to −$${warrantHigh.toFixed(2)}B` },
    ];

    svg
      .append('text')
      .attr('x', 0)
      .attr('y', 14)
      .attr('class', 'svg-micro')
      .style('font-family', 'var(--font-mono)')
      .style('letter-spacing', '0.05em')
      .text(`IMMEDIATE MTM LOSSES AT −${ddPct}% (NO DEFAULTS REQUIRED)`);

    // Grid ticks for top section
    const ticks = xBar.ticks(4);
    ticks.forEach((t) => {
      const tx = xBar(t);
      svg
        .append('line')
        .attr('x1', tx)
        .attr('y1', 26)
        .attr('x2', tx)
        .attr('y2', 148)
        .attr('stroke', t === 0 ? 'var(--ink)' : 'var(--rule)')
        .attr('stroke-width', t === 0 ? 1.5 : 1);
      svg
        .append('text')
        .attr('x', tx)
        .attr('y', 162)
        .attr('text-anchor', 'middle')
        .attr('class', 'svg-micro')
        .text(`−$${t}B`);
    });

    // $21.6B H1 FY27 Non-Cash Gain Reference Threshold
    const xGainLine = xBar(H1_NONCASH_GAINS_BN);
    svg
      .append('line')
      .attr('x1', xGainLine)
      .attr('y1', 24)
      .attr('x2', xGainLine)
      .attr('y2', 150)
      .attr('stroke', 'var(--ink)')
      .attr('stroke-width', 1.5)
      .attr('stroke-dasharray', '4 3');
    svg
      .append('text')
      .attr('x', Math.min(w - padR - 4, xGainLine + 4))
      .attr('y', 34)
      .attr('class', 'svg-micro')
      .style('font-family', 'var(--font-mono)')
      .style('fill', 'var(--ink)')
      .text('$21.6B H1 non-cash gains');

    barRows.forEach((row, idx) => {
      const y = 44 + idx * 34;
      const bw = Math.max(0, xBar(row.val) - xBar(0));
      svg
        .append('text')
        .attr('x', padL - 8)
        .attr('y', y + 14)
        .attr('text-anchor', 'end')
        .style('font-size', '11.5px')
        .style('font-weight', '500')
        .style('fill', 'var(--ink)')
        .text(row.label);

      svg
        .append('rect')
        .attr('x', xBar(0))
        .attr('y', y)
        .attr('width', bw)
        .attr('height', 20)
        .attr('fill', row.color)
        .style('cursor', 'pointer')
        .on('pointerenter', function (ev: PointerEvent) {
          window.__folioTooltip?.show(
            this,
            { cat: row.label, val: `−$${row.val.toFixed(2)}B`, sub: row.note },
            ev
          );
        })
        .on('pointerleave', () => window.__folioTooltip?.hide());

      svg
        .append('text')
        .attr('x', xBar(0) + bw + 6)
        .attr('y', y + 14)
        .style('font-family', 'var(--font-mono)')
        .style('font-size', '11px')
        .style('font-weight', '600')
        .style('fill', 'var(--ink)')
        .text(`−$${row.val.toFixed(2)}B`);
    });

    // Bottom block: NVDA Spot vs $100 Put Wall (327,622 OI) Linear Gauge
    const gaugeY = 236;
    const xSpot = d3.scaleLinear().domain([40, 180]).range([24, w - 24]);

    svg
      .append('line')
      .attr('x1', 0)
      .attr('y1', 184)
      .attr('x2', w)
      .attr('y2', 184)
      .attr('stroke', 'var(--rule)')
      .attr('stroke-width', 1);

    svg
      .append('text')
      .attr('x', 0)
      .attr('y', 204)
      .attr('class', 'svg-micro')
      .style('font-family', 'var(--font-mono)')
      .style('letter-spacing', '0.05em')
      .text('NVDA SPOT TRAJECTORY VS. $100 PUT WALL (327,622 OI)');

    // Base track
    svg
      .append('rect')
      .attr('x', xSpot(40))
      .attr('y', gaugeY - 5)
      .attr('width', xSpot(180) - xSpot(40))
      .attr('height', 10)
      .attr('fill', 'var(--neutral-data)');

    // Drawdown span from $166.19 to impliedSpot
    const clampedSpot = Math.max(40, Math.min(180, impliedSpot));
    svg
      .append('rect')
      .attr('x', xSpot(clampedSpot))
      .attr('y', gaugeY - 5)
      .attr('width', Math.max(2, xSpot(NVDA_SPOT_BASE) - xSpot(clampedSpot)))
      .attr('height', 10)
      .attr('fill', impliedSpot <= PUT_WALL_STRIKE ? 'var(--violet)' : 'var(--vermilion)');

    // $100 Put Wall Marker
    const xWall = xSpot(PUT_WALL_STRIKE);
    svg
      .append('line')
      .attr('x1', xWall)
      .attr('y1', gaugeY - 20)
      .attr('x2', xWall)
      .attr('y2', gaugeY + 20)
      .attr('stroke', 'var(--violet)')
      .attr('stroke-width', 2);
    svg
      .append('text')
      .attr('x', xWall)
      .attr('y', gaugeY + 34)
      .attr('text-anchor', 'middle')
      .style('font-family', 'var(--font-mono)')
      .style('font-size', '10px')
      .style('font-weight', '600')
      .style('fill', 'var(--violet-ink)')
      .text('$100 Put Wall (327.6k OI)');

    // $166.19 Baseline Marker
    const xBase = xSpot(NVDA_SPOT_BASE);
    svg
      .append('line')
      .attr('x1', xBase)
      .attr('y1', gaugeY - 16)
      .attr('x2', xBase)
      .attr('y2', gaugeY + 14)
      .attr('stroke', 'var(--ink)')
      .attr('stroke-width', 1.5);
    svg
      .append('text')
      .attr('x', xBase)
      .attr('y', gaugeY + 28)
      .attr('text-anchor', 'middle')
      .style('font-family', 'var(--font-mono)')
      .style('font-size', '10px')
      .style('fill', 'var(--ink-2)')
      .text('$166.19 Base');

    // Implied Spot Pin
    svg
      .append('circle')
      .attr('cx', xSpot(clampedSpot))
      .attr('cy', gaugeY)
      .attr('r', 6)
      .attr('fill', 'var(--ink)')
      .attr('stroke', 'var(--paper)')
      .attr('stroke-width', 2);
    svg
      .append('text')
      .attr('x', xSpot(clampedSpot))
      .attr('y', gaugeY - 12)
      .attr('text-anchor', 'middle')
      .style('font-family', 'var(--font-mono)')
      .style('font-size', '11px')
      .style('font-weight', '600')
      .style('fill', 'var(--ink)')
      .text(`$${impliedSpot.toFixed(2)} (−${ddPct}%)`);

    // 8-Holding Public 13F Immediate MTM Table
    if (mtmTableHost) {
      mtmTableHost.innerHTML = `
        <div class="table-scroll">
          <table class="data-table">
            <thead>
              <tr>
                <th>Ticker</th>
                <th>Active 13F Holding</th>
                <th class="is-num">Q3 Value</th>
                <th class="is-num">MTM Hit (−${ddPct}%)</th>
                <th class="is-num">Stressed Value</th>
                <th>Q3 Filing Action</th>
              </tr>
            </thead>
            <tbody>
              ${PUBLIC_13F_HOLDINGS.map((hRow) => {
                const loss = hRow.valueBn * frac;
                const rem = hRow.valueBn - loss;
                return `
                  <tr>
                    <td class="ticker-mono" style="color:var(--ink);font-weight:600;">${hRow.ticker}</td>
                    <td style="font-weight:500;">${hRow.name}</td>
                    <td class="is-num">$${hRow.valueBn.toFixed(3)}B</td>
                    <td class="is-num" style="color:var(--violet-ink);font-weight:600;">${loss > 0 ? `−$${loss.toFixed(3)}B` : '$0.000B'}</td>
                    <td class="is-num">$${rem.toFixed(3)}B</td>
                    <td class="num" style="color:${hRow.q3Action.includes('trimmed') ? 'var(--vermilion-ink)' : 'var(--ink-2)'};">${hRow.q3Action}</td>
                  </tr>
                `;
              }).join('')}
            </tbody>
            <tfoot>
              <tr>
                <td colspan="2">Public SEC Form 13F Book (8 Holdings)</td>
                <td class="is-num">$${PUBLIC_13F_TOTAL_BN.toFixed(2)}B</td>
                <td class="is-num" style="color:var(--violet-ink);">−$${hit13f.toFixed(2)}B</td>
                <td class="is-num">$${(PUBLIC_13F_TOTAL_BN - hit13f).toFixed(2)}B</td>
                <td>Full $99B Book: −$${hitFull.toFixed(2)}B</td>
              </tr>
            </tfoot>
          </table>
        </div>
      `;
    }
  }

  function renderCliffSection(): void {
    const rect = cliffEl.getBoundingClientRect();
    const w = Math.max(340, Math.round(rect.width || 620));
    const h = 330;
    const padL = 56;
    const padR = 24;
    const padT = 36;
    const padB = 46;

    const curvePts = d3.range(0, 76, 1).map((p) => {
      const a = evalAggregateAt(p);
      return {
        pct: p,
        nvdaBn: a.nvdaTotalBn,
        flooredLenderBn: a.flooredLenderLossBn,
        zeroFloorBn: a.zeroFloorLenderLossBn,
      };
    });

    cliffEl.innerHTML = '';
    const svg = d3
      .select(cliffEl)
      .append('svg')
      .attr('viewBox', `0 0 ${w} ${h}`)
      .attr('role', 'img')
      .attr('aria-label', '25 percent first-loss guarantee cliff curve comparing NVIDIA guarantee payouts versus senior lender losses from 0 to 75 percent drawdown')
      .style('width', '100%')
      .style('height', 'auto')
      .style('display', 'block');

    const x = d3.scaleLinear().domain([0, 75]).range([padL, w - padR]);
    const y = d3.scaleLinear().domain([0, 265]).range([h - padB, padT]);

    // Shaded 0-25% First-Loss Zone (NVDA absorbs 100% on the 3 floored facilities)
    svg
      .append('rect')
      .attr('x', x(0))
      .attr('y', padT)
      .attr('width', x(25) - x(0))
      .attr('height', h - padB - padT)
      .attr('fill', 'var(--violet-100)')
      .attr('opacity', 0.45);

    // Gridlines
    [0, 50, 100, 150, 200, 250].forEach((t) => {
      svg
        .append('line')
        .attr('x1', padL)
        .attr('y1', y(t))
        .attr('x2', w - padR)
        .attr('y2', y(t))
        .attr('stroke', t === 0 ? 'var(--ink)' : 'var(--rule)')
        .attr('stroke-width', t === 0 ? 1.5 : 1);
      svg
        .append('text')
        .attr('x', padL - 8)
        .attr('y', y(t) + 4)
        .attr('text-anchor', 'end')
        .attr('class', 'svg-micro')
        .text(`$${t}B`);
    });

    [0, 10, 24, 25, 40, 60, 75].forEach((t) => {
      if (t === 24) return; // avoid crowding 25% tick
      svg
        .append('line')
        .attr('x1', x(t))
        .attr('y1', padT)
        .attr('x2', x(t))
        .attr('y2', h - padB)
        .attr('stroke', t === 25 ? 'var(--violet)' : 'var(--rule)')
        .attr('stroke-width', t === 25 ? 1.5 : 1)
        .attr('stroke-dasharray', t === 25 ? '4 3' : 'none');
      svg
        .append('text')
        .attr('x', x(t))
        .attr('y', h - padB + 16)
        .attr('text-anchor', 'middle')
        .attr('class', 'svg-micro')
        .style('font-weight', t === 25 ? '600' : '500')
        .style('fill', t === 25 ? 'var(--violet-ink)' : 'var(--ink-3)')
        .text(`−${t}%`);
    });

    // Axis titles
    svg
      .append('text')
      .attr('x', padL)
      .attr('y', 16)
      .attr('class', 'svg-micro')
      .style('font-family', 'var(--font-mono)')
      .text('CONDITIONAL SPV LOSS WATERFALL ($B) · 0%–75% COLLATERAL DRAWDOWN');
    svg
      .append('text')
      .attr('x', w - padR)
      .attr('y', h - 6)
      .attr('text-anchor', 'end')
      .attr('class', 'svg-micro')
      .text('Market / GPU Collateral Drawdown (%) →');

    // Label 25% Cliff
    svg
      .append('text')
      .attr('x', x(25) + 6)
      .attr('y', padT + 14)
      .style('font-family', 'var(--font-mono)')
      .style('font-size', '10px')
      .style('font-weight', '600')
      .style('fill', 'var(--violet-ink)')
      .text('25% Cliff: Lenders take $0 before −25%');

    // Curves
    const lineNvda = d3
      .line<(typeof curvePts)[0]>()
      .x((d) => x(d.pct))
      .y((d) => y(d.nvdaBn));

    const lineFlooredLender = d3
      .line<(typeof curvePts)[0]>()
      .x((d) => x(d.pct))
      .y((d) => y(d.flooredLenderBn));

    const lineZeroFloor = d3
      .line<(typeof curvePts)[0]>()
      .x((d) => x(d.pct))
      .y((d) => y(d.zeroFloorBn));

    // NVDA Guarantee Payout curve
    svg
      .append('path')
      .datum(curvePts)
      .attr('fill', 'none')
      .attr('stroke', 'var(--violet)')
      .attr('stroke-width', 2.8)
      .attr('d', lineNvda);

    // Senior Lender Loss on the 3 Floored Facilities (flat $0 until -25%, then steep!)
    svg
      .append('path')
      .datum(curvePts)
      .attr('fill', 'none')
      .attr('stroke', 'var(--vermilion)')
      .attr('stroke-width', 2.5)
      .attr('d', lineFlooredLender);

    // Zero-Floor SPVs (Atlas $40B + Anthropic $15B + CRWV $2.3B -> External from 0%)
    svg
      .append('path')
      .datum(curvePts)
      .attr('fill', 'none')
      .attr('stroke', 'var(--ink-3)')
      .attr('stroke-width', 1.6)
      .attr('stroke-dasharray', '5 3')
      .attr('d', lineZeroFloor);

    // Active Scrubbed Drawdown Marker
    const cur = evalAggregateAt(ddPct);
    const xCur = x(ddPct);

    svg
      .append('line')
      .attr('x1', xCur)
      .attr('y1', padT)
      .attr('x2', xCur)
      .attr('y2', h - padB)
      .attr('stroke', 'var(--ink)')
      .attr('stroke-width', 1.5);

    svg
      .append('circle')
      .attr('cx', xCur)
      .attr('cy', y(cur.nvdaTotalBn))
      .attr('r', 5.5)
      .attr('fill', 'var(--violet)')
      .attr('stroke', 'var(--paper)')
      .attr('stroke-width', 2);

    svg
      .append('circle')
      .attr('cx', xCur)
      .attr('cy', y(cur.flooredLenderLossBn))
      .attr('r', 5.5)
      .attr('fill', 'var(--vermilion)')
      .attr('stroke', 'var(--paper)')
      .attr('stroke-width', 2);

    const anchorRight = ddPct > 52;
    const lblX = anchorRight ? xCur - 10 : xCur + 10;
    const anchor = anchorRight ? 'end' : 'start';

    svg
      .append('text')
      .attr('x', lblX)
      .attr('y', Math.max(padT + 26, y(cur.nvdaTotalBn) - 8))
      .attr('text-anchor', anchor)
      .style('font-family', 'var(--font-mono)')
      .style('font-size', '10.5px')
      .style('font-weight', '600')
      .style('fill', 'var(--violet-ink)')
      .text(`NVDA: $${cur.nvdaTotalBn.toFixed(2)}B`);

    svg
      .append('text')
      .attr('x', lblX)
      .attr('y', Math.min(h - padB - 10, y(cur.flooredLenderLossBn) - 8))
      .attr('text-anchor', anchor)
      .style('font-family', 'var(--font-mono)')
      .style('font-size', '10.5px')
      .style('font-weight', '600')
      .style('fill', 'var(--vermilion-ink)')
      .text(`Floored Lenders: $${cur.flooredLenderLossBn.toFixed(2)}B`);

    // Interactive click/drag scrubbing directly on the chart
    const overlay = svg
      .append('rect')
      .attr('x', padL)
      .attr('y', padT)
      .attr('width', w - padL - padR)
      .attr('height', h - padB - padT)
      .attr('fill', 'transparent')
      .style('cursor', 'ew-resize');

    overlay
      .on('pointermove', function (ev: PointerEvent) {
        const [mx] = d3.pointer(ev, this);
        const pct = Math.max(0, Math.min(75, Math.round(x.invert(mx))));
        const a = evalAggregateAt(pct);
        window.__folioTooltip?.show(
          this,
          {
            cat: `Drawdown Stress · −${pct}%`,
            val: `NVDA $${a.nvdaTotalBn.toFixed(2)}B · Lenders $${a.flooredLenderLossBn.toFixed(2)}B`,
            sub: `Zero-floor SPVs (Atlas/ANT/CRWV B): $${a.zeroFloorLenderLossBn.toFixed(2)}B external loss. Click to lock −${pct}%.`,
          },
          ev
        );
      })
      .on('pointerleave', () => window.__folioTooltip?.hide())
      .on('click', function (ev: MouseEvent) {
        const [mx] = d3.pointer(ev, this);
        const pct = Math.max(0, Math.min(75, Math.round(x.invert(mx))));
        setDrawdown(pct);
      });

    // Dynamic Cliff Explanation Callout
    if (cliffCalloutEl) {
      if (ddPct === 24) {
        cliffCalloutEl.innerHTML = `<strong>Why −24% is NVDA’s peak pain point:</strong> At −24% collateral drawdown, losses land at <strong>96.0%–97.1%</strong> of NVDA’s 25% first-loss cap—putting up to <strong>$147.24B</strong> of conditional payout onto NVDA ($120.00B FAC_NVDA_500B + $25.20B SB_ENERGY_OH + $2.04B FAC_CRWV_8_5B) while senior lenders on those 3 facilities absorb <strong>$0.00B</strong>. Lenders only begin taking losses past −25%.`;
      } else if (ddPct < 25) {
        cliffCalloutEl.innerHTML = `<strong>Inside the 25% First-Loss Zone (−${ddPct}%):</strong> NVDA absorbs 100% of conditional shortfalls across the 3 guaranteed facilities (<strong>$${cur.nvdaTotalBn.toFixed(2)}B</strong>) while senior lenders on those 3 SPVs lose <strong>$0.00B</strong>. Only the 3 unfloored $0-cap SPVs pass <strong>$${cur.zeroFloorLenderLossBn.toFixed(2)}B</strong> directly to PUBLIC_IG and bank syndicates.`;
      } else {
        cliffCalloutEl.innerHTML = `<strong>Past the 25% First-Loss Cliff (−${ddPct}%):</strong> FAC_NVDA_500B ($125.0B cap) and FAC_CRWV_8_5B ($2.1B cap) are fully exhausted, pushing <strong>$${cur.flooredLenderLossBn.toFixed(2)}B</strong> of senior credit impairment onto Wall Street &amp; IG lenders (plus <strong>$${cur.zeroFloorLenderLossBn.toFixed(2)}B</strong> on $0-floor SPVs), while NVDA’s 100%-guaranteed SB_ENERGY_OH keeps climbing to <strong>$${cur.nvdaTotalBn.toFixed(2)}B</strong> total.`;
      }
    }

    // Dynamic 6-SPV Waterfall Table
    if (spvTableHost) {
      const rows = NVDA_LINKED_SPVS.map((s) => evalFacilityAt(s, ddPct));
      const totFac = NVDA_LINKED_SPVS.reduce((acc, s) => acc + s.facilityBn, 0);
      const totCap = NVDA_LINKED_SPVS.reduce((acc, s) => acc + s.nvdaCapBn, 0);
      const totGross = rows.reduce((acc, r) => acc + r.grossLossBn, 0);
      const totNvda = rows.reduce((acc, r) => acc + r.nvdaPayoutBn, 0);
      const totLender = rows.reduce((acc, r) => acc + r.lenderLossBn, 0);

      spvTableHost.innerHTML = `
        <div class="table-scroll">
          <table class="data-table">
            <thead>
              <tr>
                <th>SPV Facility</th>
                <th class="is-num">Facility</th>
                <th class="is-num">NVDA Cap</th>
                <th class="is-num">Gross Loss (−${ddPct}%)</th>
                <th class="is-num">NVDA Payout</th>
                <th class="is-num">Cap Used</th>
                <th class="is-num">Lender / IG Loss</th>
                <th>External Bearer</th>
              </tr>
            </thead>
            <tbody>
              ${rows
                .map(
                  (r) => `
                <tr>
                  <td>
                    <span class="ticker-mono" style="color:var(--ink);font-weight:600;">${r.spv.id}</span>
                    <div style="font-size:11.5px;color:var(--ink-2);">${r.spv.name}</div>
                  </td>
                  <td class="is-num">$${r.spv.facilityBn.toFixed(1)}B</td>
                  <td class="is-num">
                    <span style="font-weight:500;">$${r.spv.nvdaCapBn.toFixed(1)}B</span>
                    <div style="font-size:11px;color:var(--ink-3);">${r.spv.capPctLabel}</div>
                  </td>
                  <td class="is-num">$${r.grossLossBn.toFixed(2)}B</td>
                  <td class="is-num" style="color:${r.nvdaPayoutBn > 0 ? 'var(--violet-ink)' : 'var(--ink-3)'};font-weight:600;">$${r.nvdaPayoutBn.toFixed(2)}B</td>
                  <td class="is-num">${r.spv.nvdaCapBn > 0 ? `${r.capUtilPct.toFixed(1)}%` : '0% floor'}</td>
                  <td class="is-num" style="color:${r.lenderLossBn > 0 ? 'var(--vermilion-ink)' : 'var(--ink-3)'};font-weight:${r.lenderLossBn > 0 ? '600' : '400'};">$${r.lenderLossBn.toFixed(2)}B</td>
                  <td style="color:var(--ink-2);font-size:12px;">${r.spv.externalBearer}</td>
                </tr>
              `
                )
                .join('')}
            </tbody>
            <tfoot>
              <tr>
                <td>3 NVDA-Floored SPVs Subtotal (FAC_500B, SB_OH, CRWV_8.5B)</td>
                <td class="is-num">$613.5B</td>
                <td class="is-num">$232.1B</td>
                <td class="is-num">$${(613.5 * (ddPct / 100)).toFixed(2)}B</td>
                <td class="is-num" style="color:var(--violet-ink);">$${cur.nvdaTotalBn.toFixed(2)}B</td>
                <td class="is-num">${((cur.nvdaTotalBn / 232.1) * 100).toFixed(1)}%</td>
                <td class="is-num" style="color:${cur.flooredLenderLossBn > 0 ? 'var(--vermilion-ink)' : 'var(--ink)'};">$${cur.flooredLenderLossBn.toFixed(2)}B</td>
                <td>Lenders $0 until −25%</td>
              </tr>
              <tr>
                <td>All 6 NVDA-Linked SPVs Combined</td>
                <td class="is-num">$${totFac.toFixed(1)}B</td>
                <td class="is-num">$${totCap.toFixed(1)}B</td>
                <td class="is-num">$${totGross.toFixed(2)}B</td>
                <td class="is-num" style="color:var(--violet-ink);">$${totNvda.toFixed(2)}B</td>
                <td class="is-num">${((totNvda / totCap) * 100).toFixed(1)}%</td>
                <td class="is-num" style="color:var(--vermilion-ink);">$${totLender.toFixed(2)}B</td>
                <td>+$${cur.zeroFloorLenderLossBn.toFixed(2)}B on $0-floor SPVs</td>
              </tr>
            </tfoot>
          </table>
        </div>
      `;
    }
  }

  function syncPresets(): void {
    presetGroup?.querySelectorAll<HTMLButtonElement>('[data-stress-preset]').forEach((btn) => {
      const val = parseInt(btn.getAttribute('data-stress-preset') || '-1', 10);
      btn.setAttribute('aria-pressed', String(val === ddPct));
    });
  }

  function setDrawdown(nextPct: number): void {
    ddPct = Math.max(0, Math.min(75, Math.round(nextPct)));
    if (slider) slider.value = String(ddPct);
    syncPresets();
    renderMtmSection();
    renderCliffSection();
  }

  slider.addEventListener('input', () => {
    setDrawdown(parseInt(slider.value, 10));
  });

  presetGroup?.querySelectorAll<HTMLButtonElement>('[data-stress-preset]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const val = parseInt(btn.getAttribute('data-stress-preset') || '24', 10);
      setDrawdown(val);
    });
  });

  // Accessible Figure Captions
  window.__folioCaption?.('cap12_cliff', {
    fig: 'FIG. 13B',
    caption: 'Conditional default waterfall across NVDA-linked SPVs ($670.8B total) showing why −24% maximizes OEM absorption ($147.24B) while senior lenders on the 3 floored facilities absorb $0.00B.',
    source: 'Source: Neo4j AuraDB SPV guarantee audit, SEC Form 13F-HR (Q3 2026), and November 2026 options OI tape.',
    cols: [
      { label: 'Drawdown', num: false },
      { label: 'Public 13F MTM', num: true },
      { label: 'Full $99B MTM', num: true },
      { label: 'NVDA Spot', num: true },
      { label: 'NVDA Guar. Payout', num: true },
      { label: 'Floored Lender Loss', num: true },
    ],
    rows: [10, 24, 25, 40, 60, 75].map((p) => {
      const a = evalAggregateAt(p);
      return [
        `−${p}%`,
        fmtUsdBn(-PUBLIC_13F_TOTAL_BN * (p / 100), true),
        fmtUsdBn(-FULL_PORTFOLIO_BN * (p / 100), true),
        `$${(NVDA_SPOT_BASE * (1 - p / 100)).toFixed(2)}`,
        fmtUsdBn(a.nvdaTotalBn),
        fmtUsdBn(a.flooredLenderLossBn),
      ];
    }),
  });

  setDrawdown(24);

  let resizeTimer: number | undefined;
  const ro = new ResizeObserver(() => {
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(() => {
      renderMtmSection();
      renderCliffSection();
    }, 120);
  });
  ro.observe(cliffChartHost);

  document.addEventListener('folio:themechange', () => {
    renderMtmSection();
    renderCliffSection();
  });
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initStressTest);
} else {
  initStressTest();
}
