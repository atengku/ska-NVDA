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

interface CaptionApi {
  refreshTable: () => void;
}

declare global {
  interface Window {
    __folioTooltip?: FolioTooltipController;
    __folioCaption?: (hostId: string, opts: CaptionOptions) => CaptionApi;
  }
}

interface StockPoint {
  dateStr: string;
  label: string;
  date: Date;
  close: number;
  phase: 'pre' | 'nov-pre' | 'post-resign';
  buybackBn?: number;
  event?: string;
}

interface BuybackWindow {
  id: string;
  label: string;
  shortLabel: string;
  startStr: string;
  endStr: string;
  spentBn: number;
  sharesM: number;
  vwap: number;
  authRemainingBn: number;
  note: string;
}

interface NovDerivDay {
  dateStr: string;
  short: string;
  weekGroup: 'Week 1 (Nov 2–6)' | 'Week 2 (Nov 9–13)' | 'Mid-Nov (Nov 16–18)';
  close: number;
  callM: number;
  putM: number;
  pcRatio: number;
  futuresGrossBn: number;
  futuresNetBn: number; // negative = net institutional futures selling
  buybackEstM: number; // est daily buyback shares (M) in Nov
  catalyst?: string;
}

const parseDay = (iso: string): Date => {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d, 12, 0, 0);
};

/* Grounded NVDA stock closes: weekly Late Jun – Oct 2026 + daily Nov 2 – Nov 18, 2026 */
const STOCK_SERIES: StockPoint[] = [
  { dateStr: '2026-06-26', label: '26 Jun', date: parseDay('2026-06-26'), close: 198.40, phase: 'pre', event: 'Late-June baseline' },
  { dateStr: '2026-06-30', label: '30 Jun', date: parseDay('2026-06-30'), close: 199.87, phase: 'pre', event: 'June month-end close' },
  { dateStr: '2026-07-03', label: '03 Jul', date: parseDay('2026-07-03'), close: 194.50, phase: 'pre' },
  { dateStr: '2026-07-10', label: '10 Jul', date: parseDay('2026-07-10'), close: 202.80, phase: 'pre' },
  { dateStr: '2026-07-17', label: '17 Jul', date: parseDay('2026-07-17'), close: 202.81, phase: 'pre' },
  { dateStr: '2026-07-24', label: '24 Jul', date: parseDay('2026-07-24'), close: 206.84, phase: 'pre', buybackBn: 19.70, event: 'Q2 FY27 close: $19.7bn buybacks (94m sh @ $209.57)' },
  { dateStr: '2026-07-31', label: '31 Jul', date: parseDay('2026-07-31'), close: 200.53, phase: 'pre' },
  { dateStr: '2026-08-07', label: '07 Aug', date: parseDay('2026-08-07'), close: 221.00, phase: 'pre' },
  { dateStr: '2026-08-14', label: '14 Aug', date: parseDay('2026-08-14'), close: 218.29, phase: 'pre' },
  { dateStr: '2026-08-21', label: '21 Aug', date: parseDay('2026-08-21'), close: 222.27, phase: 'pre' },
  { dateStr: '2026-08-28', label: '28 Aug', date: parseDay('2026-08-28'), close: 217.55, phase: 'pre' },
  { dateStr: '2026-09-04', label: '04 Sep', date: parseDay('2026-09-04'), close: 230.36, phase: 'pre', event: 'Board adds record +$150bn buyback auth ($235bn total)' },
  { dateStr: '2026-09-11', label: '11 Sep', date: parseDay('2026-09-11'), close: 218.29, phase: 'pre' },
  { dateStr: '2026-09-18', label: '18 Sep', date: parseDay('2026-09-18'), close: 222.27, phase: 'pre' },
  { dateStr: '2026-09-25', label: '25 Sep', date: parseDay('2026-09-25'), close: 225.07, phase: 'pre' },
  { dateStr: '2026-09-30', label: '30 Sep', date: parseDay('2026-09-30'), close: 228.38, phase: 'pre', event: 'Q3 2026 SEC Form 13F period cutoff ($48.33bn book)' },
  { dateStr: '2026-10-02', label: '02 Oct', date: parseDay('2026-10-02'), close: 233.95, phase: 'pre' },
  { dateStr: '2026-10-06', label: '06 Oct', date: parseDay('2026-10-06'), close: 239.24, phase: 'pre', event: 'All-time closing peak $239.24 ($243.37 intraday)' },
  { dateStr: '2026-10-09', label: '09 Oct', date: parseDay('2026-10-09'), close: 229.28, phase: 'pre' },
  { dateStr: '2026-10-16', label: '16 Oct', date: parseDay('2026-10-16'), close: 214.13, phase: 'pre' },
  { dateStr: '2026-10-23', label: '23 Oct', date: parseDay('2026-10-23'), close: 210.96, phase: 'pre', buybackBn: 22.00, event: 'Q3 FY27 close: $22.0bn buybacks ($227.3bn auth left)' },
  { dateStr: '2026-10-30', label: '30 Oct', date: parseDay('2026-10-30'), close: 204.64, phase: 'pre' },
  { dateStr: '2026-11-02', label: '02 Nov', date: parseDay('2026-11-02'), close: 202.06, phase: 'nov-pre' },
  { dateStr: '2026-11-03', label: '03 Nov', date: parseDay('2026-11-03'), close: 206.69, phase: 'nov-pre' },
  { dateStr: '2026-11-04', label: '04 Nov', date: parseDay('2026-11-04'), close: 200.13, phase: 'nov-pre' },
  { dateStr: '2026-11-05', label: '05 Nov', date: parseDay('2026-11-05'), close: 181.60, phase: 'nov-pre', event: 'Early-Nov macro tech unwind (−8.9bn net futures selling)' },
  { dateStr: '2026-11-06', label: '06 Nov', date: parseDay('2026-11-06'), close: 186.64, phase: 'nov-pre' },
  { dateStr: '2026-11-09', label: '09 Nov', date: parseDay('2026-11-09'), close: 178.67, phase: 'nov-pre' },
  { dateStr: '2026-11-10', label: '10 Nov', date: parseDay('2026-11-10'), close: 168.89, phase: 'nov-pre' },
  { dateStr: '2026-11-11', label: '11 Nov', date: parseDay('2026-11-11'), close: 173.73, phase: 'post-resign', event: 'Jensen Huang resigns effective Nov 11 (pre-news close $173.73)' },
  { dateStr: '2026-11-12', label: '12 Nov', date: parseDay('2026-11-12'), close: 166.19, phase: 'post-resign', event: 'Official resignation release; Colette Kress named Interim CEO' },
  { dateStr: '2026-11-13', label: '13 Nov', date: parseDay('2026-11-13'), close: 162.85, phase: 'post-resign' },
  { dateStr: '2026-11-16', label: '16 Nov', date: parseDay('2026-11-16'), close: 156.14, phase: 'post-resign', event: 'Q3 2026 Form 13F-HR filed; 10b5-1 dip repurchases accelerate' },
  { dateStr: '2026-11-17', label: '17 Nov', date: parseDay('2026-11-17'), close: 155.46, phase: 'post-resign' },
  { dateStr: '2026-11-18', label: '18 Nov', date: parseDay('2026-11-18'), close: 150.96, phase: 'post-resign', buybackBn: 4.72, event: 'Mid-Nov close $150.96 ($148.80 low · −13.1% vs Nov 11)' }
];

const BUYBACK_WINDOWS: BuybackWindow[] = [
  {
    id: 'q2-fy27',
    label: 'Q2 FY27 Repurchases (Jun–Jul 26)',
    shortLabel: 'Q2 Buybacks · $19.7bn @ $209.57',
    startStr: '2026-06-26',
    endStr: '2026-07-26',
    spentBn: 19.70,
    sharesM: 94.0,
    vwap: 209.57,
    authRemainingBn: 99.0,
    note: '94.0m shares retired in Q2 FY27 (10-Q); $26.0bn total capital returned incl. dividends'
  },
  {
    id: 'q3-fy27',
    label: 'Q3 FY27 Repurchases (Jul 27–Oct 25)',
    shortLabel: 'Q3 Buybacks · $22.0bn @ $221.33',
    startStr: '2026-07-28',
    endStr: '2026-10-25',
    spentBn: 22.00,
    sharesM: 99.4,
    vwap: 221.33,
    authRemainingBn: 227.3,
    note: 'Record +$150bn Sep 2026 authorization lifted pool to $235bn; $227.3bn left after Q3'
  },
  {
    id: 'nov-dip',
    label: 'Post-Resignation 10b5-1 Dip Window (Nov 12–18)',
    shortLabel: 'Nov Dip · $4.72bn @ $157.48',
    startStr: '2026-11-11',
    endStr: '2026-11-18',
    spentBn: 4.72,
    sharesM: 30.0,
    vwap: 157.48,
    authRemainingBn: 222.58,
    note: 'Accelerated Rule 10b5-1 dip execution retiring ~30.0m shares ($487m saved vs Nov 11)'
  }
];

/* Daily derivatives & hedging series across the first two weeks of November + mid-Nov settlement */
const NOV_DERIVATIVES: NovDerivDay[] = [
  { dateStr: '2026-11-02', short: '02 Nov', weekGroup: 'Week 1 (Nov 2–6)', close: 202.06, callM: 2.18, putM: 1.26, pcRatio: 0.58, futuresGrossBn: 18.4, futuresNetBn: -1.4, buybackEstM: 1.4 },
  { dateStr: '2026-11-03', short: '03 Nov', weekGroup: 'Week 1 (Nov 2–6)', close: 206.69, callM: 2.42, putM: 1.38, pcRatio: 0.57, futuresGrossBn: 19.8, futuresNetBn: 2.1, buybackEstM: 1.2 },
  { dateStr: '2026-11-04', short: '04 Nov', weekGroup: 'Week 1 (Nov 2–6)', close: 200.13, callM: 2.35, putM: 1.69, pcRatio: 0.72, futuresGrossBn: 22.6, futuresNetBn: -3.8, buybackEstM: 1.6 },
  { dateStr: '2026-11-05', short: '05 Nov', weekGroup: 'Week 1 (Nov 2–6)', close: 181.60, callM: 3.10, putM: 2.98, pcRatio: 0.96, futuresGrossBn: 34.2, futuresNetBn: -8.9, buybackEstM: 2.8, catalyst: 'Tech momentum break; −$8.9bn net futures selling' },
  { dateStr: '2026-11-06', short: '06 Nov', weekGroup: 'Week 1 (Nov 2–6)', close: 186.64, callM: 2.74, putM: 1.95, pcRatio: 0.71, futuresGrossBn: 24.5, futuresNetBn: 1.6, buybackEstM: 2.1 },
  { dateStr: '2026-11-09', short: '09 Nov', weekGroup: 'Week 2 (Nov 9–13)', close: 178.67, callM: 2.62, putM: 2.20, pcRatio: 0.84, futuresGrossBn: 26.8, futuresNetBn: -4.9, buybackEstM: 2.5 },
  { dateStr: '2026-11-10', short: '10 Nov', weekGroup: 'Week 2 (Nov 9–13)', close: 168.89, callM: 3.05, putM: 3.18, pcRatio: 1.04, futuresGrossBn: 35.6, futuresNetBn: -9.4, buybackEstM: 3.4, catalyst: 'Pre-announcement put skew crosses 1.04×' },
  { dateStr: '2026-11-11', short: '11 Nov', weekGroup: 'Week 2 (Nov 9–13)', close: 173.73, callM: 2.88, putM: 2.42, pcRatio: 0.84, futuresGrossBn: 29.1, futuresNetBn: -2.2, buybackEstM: 2.6, catalyst: 'Huang resigns effective EOD ($173.73 benchmark)' },
  { dateStr: '2026-11-12', short: '12 Nov', weekGroup: 'Week 2 (Nov 9–13)', close: 166.19, callM: 4.15, putM: 5.23, pcRatio: 1.26, futuresGrossBn: 52.4, futuresNetBn: -16.8, buybackEstM: 5.2, catalyst: 'Resignation announced: record 5.23m puts & −$16.8bn futures sell' },
  { dateStr: '2026-11-13', short: '13 Nov', weekGroup: 'Week 2 (Nov 9–13)', close: 162.85, callM: 3.86, putM: 4.28, pcRatio: 1.11, futuresGrossBn: 44.8, futuresNetBn: -11.9, buybackEstM: 5.8, catalyst: 'Interim CEO transition; heavy institutional futures de-risking' },
  { dateStr: '2026-11-16', short: '16 Nov', weekGroup: 'Mid-Nov (Nov 16–18)', close: 156.14, callM: 3.64, putM: 3.31, pcRatio: 0.91, futuresGrossBn: 38.2, futuresNetBn: -7.6, buybackEstM: 6.4, catalyst: 'Q3 13F filed; 10b5-1 absorbs 6.4m shares' },
  { dateStr: '2026-11-17', short: '17 Nov', weekGroup: 'Mid-Nov (Nov 16–18)', close: 155.46, callM: 3.42, putM: 2.56, pcRatio: 0.75, futuresGrossBn: 31.4, futuresNetBn: -3.4, buybackEstM: 6.0 },
  { dateStr: '2026-11-18', short: '18 Nov', weekGroup: 'Mid-Nov (Nov 16–18)', close: 150.96, callM: 3.95, putM: 2.80, pcRatio: 0.71, futuresGrossBn: 36.9, futuresNetBn: -6.1, buybackEstM: 6.6, catalyst: '$150.96 close: OTM call buying rebounds (0.71 P/C)' }
];

const BENCHMARKS = {
  resignation: { label: 'Nov 11 Pre-Resignation ($173.73)', short: 'Nov 11 ($173.73)', price: 173.73 },
  q3vwap: { label: 'Q3 Buyback VWAP ($221.33)', short: 'Q3 VWAP ($221.33)', price: 221.33 },
  peak: { label: 'Oct 6 Closing Peak ($239.24)', short: 'Oct 6 Peak ($239.24)', price: 239.24 }
} as const;

type BenchmarkKey = keyof typeof BENCHMARKS;
type ExecBasis = 'vwap' | 'spot';
type DerivMode = 'combined' | 'options' | 'futures';

const EXEC_PRICES: Record<ExecBasis, { label: string; price: number }> = {
  vwap: { label: 'Nov 12–18 Dip VWAP ($157.48)', price: 157.48 },
  spot: { label: 'Nov 18 Close ($150.96)', price: 150.96 }
};

const fmtNum = (val: number, dec = 2): string =>
  new Intl.NumberFormat('en-GB', { minimumFractionDigits: dec, maximumFractionDigits: dec }).format(val);

function showTip(owner: Element, payload: TooltipPayload, ev?: PointerEvent | MouseEvent): void {
  if (window.__folioTooltip) {
    window.__folioTooltip.show(owner, payload, ev);
  }
}

function hideTip(): void {
  if (window.__folioTooltip) {
    window.__folioTooltip.hide();
  }
}

/* ============================================================================
   PART 1: SPREAD 02 — NVDA STOCK, BUYBACK SAVINGS & NOV DERIVATIVES (D3)
   ============================================================================ */
function initSpread02MarketBuyback(): void {
  const priceHost = document.getElementById('chart01b_price');
  const derivHost = document.getElementById('chart01b_deriv');
  if (!priceHost || !derivHost) return;

  let trancheBn = 4.72; // Default: realized 5-session Nov 12–18 10b5-1 window ($4.72bn / 30.0m sh)
  let execBasis: ExecBasis = 'vwap';
  let benchKey: BenchmarkKey = 'resignation';

  let showBuybacks = true;
  let showSavingsWedge = true;
  let showNovPulse = true;
  let derivMode: DerivMode = 'combined';

  // Calculator DOM refs
  const sliderEl = document.getElementById('bbTrancheSlider') as HTMLInputElement | null;
  const sliderValEl = document.getElementById('bbTrancheVal');
  const kpiSavedVal = document.getElementById('bbKpiSaved');
  const kpiSavedSub = document.getElementById('bbKpiSavedSub');
  const kpiSharesVal = document.getElementById('bbKpiShares');
  const kpiSharesSub = document.getElementById('bbKpiSharesSub');
  const kpiDiscVal = document.getElementById('bbKpiDiscount');
  const kpiDiscSub = document.getElementById('bbKpiDiscountSub');
  const kpiAuthVal = document.getElementById('bbKpiAuth');
  const kpiAuthSub = document.getElementById('bbKpiAuthSub');

  function updateCalculatorReadouts(): void {
    const execPrice = EXEC_PRICES[execBasis].price;
    const bench = BENCHMARKS[benchKey];
    const sharesRetiredM = (trancheBn * 1000) / execPrice; // in millions
    const costAtBenchBn = (sharesRetiredM * bench.price) / 1000;
    const cashSavedBn = costAtBenchBn - trancheBn;
    const sharesAtBenchM = (trancheBn * 1000) / bench.price;
    const bonusSharesM = sharesRetiredM - sharesAtBenchM;
    const perShareDisc = bench.price - execPrice;
    const pctDisc = (perShareDisc / bench.price) * 100;
    const remAuthBn = Math.max(0, 227.30 - trancheBn);

    if (sliderValEl) sliderValEl.textContent = `$${fmtNum(trancheBn, 2)}bn`;

    if (kpiSavedVal) {
      kpiSavedVal.textContent = Math.abs(cashSavedBn) >= 1
        ? `$${fmtNum(cashSavedBn, 2)}bn`
        : `$${fmtNum(cashSavedBn * 1000, 1)}m`;
    }
    if (kpiSavedSub) {
      kpiSavedSub.textContent = `cash saved retiring ${fmtNum(sharesRetiredM, 1)}m sh vs ${bench.short}`;
    }

    if (kpiSharesVal) {
      kpiSharesVal.textContent = `${fmtNum(sharesRetiredM, 2)}m sh`;
    }
    if (kpiSharesSub) {
      kpiSharesSub.textContent = `+${fmtNum(bonusSharesM, 2)}m bonus shares vs ${bench.short} (${fmtNum(sharesAtBenchM, 1)}m)`;
    }

    if (kpiDiscVal) {
      kpiDiscVal.textContent = `−$${fmtNum(perShareDisc, 2)}`;
    }
    if (kpiDiscSub) {
      kpiDiscSub.textContent = `per share (−${fmtNum(pctDisc, 1)}%) · ${EXEC_PRICES[execBasis].label}`;
    }

    if (kpiAuthVal) {
      kpiAuthVal.textContent = `$${fmtNum(remAuthBn, 2)}bn`;
    }
    if (kpiAuthSub) {
      kpiAuthSub.textContent = `remaining of $227.30bn Q4 pool ($235bn Sep plan)`;
    }
  }

  /* Caption tables */
  const priceCapApi = window.__folioCaption?.('cap01b_price', {
    fig: 'FIG. 02A',
    caption: 'NVDA closing share price (26 Jun – 18 Nov 2026) overlaid with FY27 share buyback tranches, Nov 11 CEO resignation discount wedge, and Nov derivatives pulse.',
    source: 'Source: NASDAQ historical closes, NVIDIA Q2/Q3 FY27 Form 10-Q ($235bn repurchase program), Nov 2026 filings',
    cols: [
      { label: 'Date', num: false },
      { label: 'NVDA Close ($)', num: true },
      { label: 'vs Nov 11 ($173.73)', num: true },
      { label: 'Catalyst / Buyback Milestone', num: false }
    ],
    getRows: () => STOCK_SERIES.map(p => {
      const diff = p.close - 173.73;
      const diffStr = `${diff >= 0 ? '+' : '−'}$${fmtNum(Math.abs(diff), 2)}`;
      return [p.dateStr, `$${fmtNum(p.close, 2)}`, diffStr, p.event || '—'];
    })
  });

  const derivCapApi = window.__folioCaption?.('cap01b_deriv', {
    fig: 'FIG. 02B',
    caption: 'Daily NVDA Call & Put options volume (millions of contracts), Put/Call ratio, and single-stock / NQ-implied futures volume & net institutional selling (2–18 Nov 2026).',
    source: 'Source: OPRA options tape & CME/single-stock NVDA futures volume composite, 2–18 Nov 2026',
    cols: [
      { label: 'Session', num: false },
      { label: 'NVDA Close', num: true },
      { label: 'Call Vol (m)', num: true },
      { label: 'Put Vol (m)', num: true },
      { label: 'Put/Call', num: true },
      { label: 'Futures Vol ($bn)', num: true },
      { label: 'Net Futures ($bn)', num: true },
      { label: 'Est. 10b5-1 (m sh)', num: true }
    ],
    getRows: () => NOV_DERIVATIVES.map(d => [
      `${d.short} (${d.weekGroup.split(' ')[0]} ${d.weekGroup.split(' ')[1] || ''})`.trim(),
      `$${fmtNum(d.close, 2)}`,
      `${fmtNum(d.callM, 2)}m`,
      `${fmtNum(d.putM, 2)}m`,
      `${fmtNum(d.pcRatio, 2)}×`,
      `$${fmtNum(d.futuresGrossBn, 1)}bn`,
      `${d.futuresNetBn >= 0 ? '+' : '−'}$${fmtNum(Math.abs(d.futuresNetBn), 1)}bn`,
      `${fmtNum(d.buybackEstM, 1)}m`
    ])
  });

  /* D3 Renderer A: Stock Price + Buyback Plan + Dip Savings Wedge + Nov Pulse */
  function renderPriceChart(): void {
    if (!priceHost) return;
    const w = Math.max(300, priceHost.clientWidth || 880);
    const compact = w < 560;
    const h = compact ? 330 : 390;
    const padL = 52;
    const padR = showBuybacks && !compact ? 54 : 18;
    const padT = 30;
    const padB = 42;

    priceHost.innerHTML = '';

    const svg = d3.select(priceHost)
      .append('svg')
      .attr('viewBox', `0 0 ${w} ${h}`)
      .attr('role', 'group')
      .attr('aria-label', 'D3 chart of NVDA stock price from late June 2026 to mid-November 2026 overlaid with share buyback tranches and post-resignation dip savings')
      .style('width', '100%')
      .style('height', 'auto')
      .style('display', 'block')
      .style('overflow', 'visible');

    const defs = svg.append('defs');
    const wedgePat = defs.append('pattern')
      .attr('id', 'd3-dip-savings-hatch')
      .attr('width', 6)
      .attr('height', 6)
      .attr('patternUnits', 'userSpaceOnUse')
      .attr('patternTransform', 'rotate(45)');
    wedgePat.append('rect')
      .attr('width', 6)
      .attr('height', 6)
      .attr('fill', 'var(--violet-100)');
    wedgePat.append('line')
      .attr('x1', 0).attr('y1', 0).attr('x2', 0).attr('y2', 6)
      .attr('stroke', 'var(--violet)')
      .attr('stroke-width', 1.6)
      .attr('stroke-opacity', 0.55);

    const xMin = parseDay('2026-06-24');
    const xMax = parseDay('2026-11-20');
    const xScale = d3.scaleTime()
      .domain([xMin, xMax])
      .range([padL, w - padR]);

    const yPrice = d3.scaleLinear()
      .domain([140, 252])
      .range([h - padB, padT]);

    const yBuyback = d3.scaleLinear()
      .domain([0, 30])
      .range([h - padB, padT + (h - padT - padB) * 0.42]);

    const gridG = svg.append('g');
    const priceTicks = [140, 160, 180, 200, 220, 240];
    priceTicks.forEach(t => {
      const y = yPrice(t);
      gridG.append('line')
        .attr('x1', padL)
        .attr('x2', w - padR)
        .attr('y1', y)
        .attr('y2', y)
        .attr('stroke', t === 140 ? 'var(--ink)' : 'var(--rule)')
        .attr('stroke-width', t === 140 ? 1.5 : 1);
      gridG.append('text')
        .attr('x', padL - 8)
        .attr('y', y + 4)
        .attr('text-anchor', 'end')
        .attr('class', 'svg-micro')
        .text(`$${t}`);
    });

    gridG.append('text')
      .attr('x', padL)
      .attr('y', 14)
      .attr('class', 'svg-micro')
      .text('NVDA Share Price (USD)');

    if (showBuybacks && !compact) {
      gridG.append('text')
        .attr('x', w - padR)
        .attr('y', 14)
        .attr('text-anchor', 'end')
        .attr('class', 'svg-micro')
        .text('Buyback Tranche ($bn)');
      [0, 10, 20, 30].forEach(bt => {
        const by = yBuyback(bt);
        gridG.append('text')
          .attr('x', w - padR + 8)
          .attr('y', by + 4)
          .attr('text-anchor', 'start')
          .attr('class', 'svg-micro')
          .style('fill', 'var(--ink-3)')
          .text(`$${bt}bn`);
      });
    }

    const monthDates = [
      { d: parseDay('2026-06-26'), l: 'Late Jun' },
      { d: parseDay('2026-07-15'), l: 'Jul 26' },
      { d: parseDay('2026-08-15'), l: 'Aug 26' },
      { d: parseDay('2026-09-15'), l: 'Sep 26' },
      { d: parseDay('2026-10-15'), l: 'Oct 26' },
      { d: parseDay('2026-11-02'), l: 'Nov W1' },
      { d: parseDay('2026-11-11'), l: '11 Nov' },
      { d: parseDay('2026-11-18'), l: '18 Nov' }
    ];
    monthDates.forEach((m, idx) => {
      if (compact && (idx === 1 || idx === 3 || idx === 5)) return;
      const x = xScale(m.d);
      gridG.append('line')
        .attr('x1', x).attr('x2', x)
        .attr('y1', h - padB).attr('y2', h - padB + 5)
        .attr('stroke', 'var(--ink)')
        .attr('stroke-width', 1);
      gridG.append('text')
        .attr('x', x)
        .attr('y', h - padB + 18)
        .attr('text-anchor', idx === monthDates.length - 1 ? 'end' : 'middle')
        .attr('class', 'svg-micro')
        .text(m.l);
    });

    /* Layer 1: Buyback Windows (Tranche Spend Bars + Effective VWAP Lines) */
    if (showBuybacks) {
      const bbG = svg.append('g').attr('class', 'd3-buyback-layer');
      BUYBACK_WINDOWS.forEach((bw, idx) => {
        const x0 = xScale(parseDay(bw.startStr));
        const x1 = xScale(parseDay(bw.endStr));
        const bwW = Math.max(8, x1 - x0);
        const spentToShow = bw.id === 'nov-dip' ? Math.min(30, trancheBn) : bw.spentBn;
        const barTop = yBuyback(spentToShow);
        const barH = (h - padB) - barTop;
        const isDip = bw.id === 'nov-dip';

        const rect = bbG.append('rect')
          .attr('x', x0)
          .attr('y', barTop)
          .attr('width', bwW)
          .attr('height', Math.max(2, barH))
          .attr('fill', isDip ? 'var(--violet)' : 'var(--neutral-data)')
          .attr('fill-opacity', isDip ? 0.24 : 0.42)
          .attr('stroke', isDip ? 'var(--violet)' : 'var(--rule)')
          .attr('stroke-width', 1)
          .style('cursor', 'pointer');

        // Horizontal VWAP line across the window
        const vwapVal = isDip ? EXEC_PRICES[execBasis].price : bw.vwap;
        const vy = yPrice(vwapVal);
        bbG.append('line')
          .attr('x1', x0)
          .attr('x2', x1)
          .attr('y1', vy)
          .attr('y2', vy)
          .attr('stroke', isDip ? 'var(--violet)' : 'var(--vermilion)')
          .attr('stroke-width', 1.75)
          .attr('stroke-dasharray', '4 3');

        if (!compact && idx < 2) {
          bbG.append('text')
            .attr('x', x0 + 6)
            .attr('y', vy - 6)
            .attr('class', 'svg-micro')
            .style('fill', 'var(--vermilion-ink)')
            .style('font-weight', '500')
            .text(bw.shortLabel);
        }

        const info: TooltipPayload = {
          cat: bw.label,
          val: `$${fmtNum(isDip ? trancheBn : bw.spentBn, 2)}bn · VWAP $${fmtNum(vwapVal, 2)}`,
          sub: bw.note
        };
        const node = rect.node();
        if (node) {
          rect
            .on('pointerenter', (ev: PointerEvent) => showTip(node, info, ev))
            .on('pointermove', (ev: PointerEvent) => showTip(node, info, ev))
            .on('pointerleave', () => hideTip());
        }
      });

      // Sep 4 +$150bn Authorization Milestone Rule
      const sepX = xScale(parseDay('2026-09-04'));
      bbG.append('line')
        .attr('x1', sepX).attr('x2', sepX)
        .attr('y1', padT + 4).attr('y2', h - padB)
        .attr('stroke', 'var(--ink-3)')
        .attr('stroke-width', 1)
        .attr('stroke-dasharray', '2 3');
      if (!compact) {
        bbG.append('text')
          .attr('x', sepX - 5)
          .attr('y', padT + 14)
          .attr('text-anchor', 'end')
          .attr('class', 'svg-micro')
          .style('fill', 'var(--ink-2)')
          .text('Sep 26: +$150bn Buyback Auth ($235bn)');
      }
    }

    /* Layer 2: Post-Resignation Dip Savings Wedge (Nov 11 → Nov 18) */
    const benchPrice = BENCHMARKS[benchKey].price;
    const postPts = STOCK_SERIES.filter(p => p.date >= parseDay('2026-11-11'));
    if (showSavingsWedge && postPts.length > 1) {
      const wedgeG = svg.append('g').attr('class', 'd3-savings-wedge');
      const wedgeArea = d3.area<StockPoint>()
        .x(d => xScale(d.date))
        .y0(() => yPrice(benchPrice))
        .y1(d => yPrice(d.close))
        .curve(d3.curveMonotoneX);

      wedgeG.append('path')
        .datum(postPts)
        .attr('d', wedgeArea)
        .attr('fill', 'url(#d3-dip-savings-hatch)')
        .attr('stroke', 'none');

      // Benchmark reference horizontal line across Nov 11–18
      const xResign = xScale(parseDay('2026-11-11'));
      const xEnd = xScale(parseDay('2026-11-18'));
      wedgeG.append('line')
        .attr('x1', xResign)
        .attr('x2', xEnd)
        .attr('y1', yPrice(benchPrice))
        .attr('y2', yPrice(benchPrice))
        .attr('stroke', 'var(--ink)')
        .attr('stroke-width', 1.5)
        .attr('stroke-dasharray', '3 2');

      // Vertical resignation event rule on Nov 11
      wedgeG.append('line')
        .attr('x1', xResign).attr('x2', xResign)
        .attr('y1', padT).attr('y2', h - padB)
        .attr('stroke', 'var(--violet)')
        .attr('stroke-width', 1.5);

      wedgeG.append('text')
        .attr('x', xResign - 6)
        .attr('y', padT + (compact ? 12 : 30))
        .attr('text-anchor', 'end')
        .attr('class', 'svg-micro')
        .style('fill', 'var(--violet-ink)')
        .style('font-weight', '600')
        .text(compact ? '11 Nov: Huang resigns' : '11 Nov: CEO Huang resigns ($173.73)');
    }

    /* Layer 3: Nov 2–18 Futures Selling & Options Volume Pulse Overlay */
    if (showNovPulse) {
      const pulseG = svg.append('g').attr('class', 'd3-nov-pulse');
      const pulseScale = d3.scaleLinear().domain([0, 20]).range([0, 42]);
      NOV_DERIVATIVES.forEach(nd => {
        const dDate = parseDay(nd.dateStr);
        const cx = xScale(dDate);
        const sellMag = Math.abs(Math.min(0, nd.futuresNetBn));
        if (sellMag > 0) {
          const bh = pulseScale(sellMag);
          pulseG.append('line')
            .attr('x1', cx).attr('x2', cx)
            .attr('y1', h - padB)
            .attr('y2', h - padB - bh)
            .attr('stroke', nd.pcRatio >= 1.0 ? 'var(--violet)' : 'var(--vermilion)')
            .attr('stroke-width', compact ? 2 : 3)
            .attr('stroke-opacity', 0.78);
        }
      });
    }

    /* Layer 4: NVDA Price Area & Main Line */
    const priceArea = d3.area<StockPoint>()
      .x(d => xScale(d.date))
      .y0(h - padB)
      .y1(d => yPrice(d.close))
      .curve(d3.curveMonotoneX);

    svg.append('path')
      .datum(STOCK_SERIES)
      .attr('d', priceArea)
      .attr('fill', 'var(--ink)')
      .attr('fill-opacity', 0.045);

    const priceLine = d3.line<StockPoint>()
      .x(d => xScale(d.date))
      .y(d => yPrice(d.close))
      .curve(d3.curveMonotoneX);

    svg.append('path')
      .datum(STOCK_SERIES)
      .attr('d', priceLine)
      .attr('fill', 'none')
      .attr('stroke', 'var(--ink)')
      .attr('stroke-width', 2.25);

    // Highlight post-resignation dip segment in primary series accent
    svg.append('path')
      .datum(postPts)
      .attr('d', priceLine)
      .attr('fill', 'none')
      .attr('stroke', 'var(--violet)')
      .attr('stroke-width', 2.8);

    /* Key Milestone Callout Dots & Labels */
    const keyDates = new Set(['2026-06-26', '2026-07-24', '2026-09-04', '2026-10-06', '2026-10-23', '2026-11-11', '2026-11-12', '2026-11-18']);
    const ptsG = svg.append('g');

    STOCK_SERIES.forEach(pt => {
      if (!keyDates.has(pt.dateStr)) return;
      const cx = xScale(pt.date);
      const cy = yPrice(pt.close);
      const isResign = pt.dateStr === '2026-11-11' || pt.dateStr === '2026-11-12' || pt.dateStr === '2026-11-18';
      const dot = ptsG.append('circle')
        .attr('cx', cx)
        .attr('cy', cy)
        .attr('r', pt.dateStr === '2026-11-18' || pt.dateStr === '2026-11-11' ? 5 : 4)
        .attr('fill', isResign ? 'var(--violet)' : 'var(--paper)')
        .attr('stroke', isResign ? 'var(--violet)' : 'var(--ink)')
        .attr('stroke-width', 2)
        .attr('tabindex', 0)
        .attr('role', 'img')
        .attr('aria-label', `${pt.label} 2026: NVDA close $${fmtNum(pt.close, 2)}. ${pt.event || ''}`)
        .style('cursor', 'pointer');

      const diffNov11 = pt.close - 173.73;
      const info: TooltipPayload = {
        cat: `NVDA · ${pt.label} 2026`,
        val: `$${fmtNum(pt.close, 2)} (${diffNov11 >= 0 ? '+' : '−'}$${fmtNum(Math.abs(diffNov11), 2)} vs Nov 11)`,
        sub: pt.event || 'NASDAQ official close'
      };
      const node = dot.node();
      if (node) {
        dot
          .on('pointerenter', (ev: PointerEvent) => showTip(node, info, ev))
          .on('pointermove', (ev: PointerEvent) => showTip(node, info, ev))
          .on('pointerleave', () => hideTip())
          .on('focus', () => showTip(node, info))
          .on('blur', () => hideTip());
      }
    });

    // Peak ($239.24) & Latest ($150.96) direct value labels
    const peakPt = STOCK_SERIES.find(d => d.dateStr === '2026-10-06');
    if (peakPt && !compact) {
      ptsG.append('text')
        .attr('x', xScale(peakPt.date))
        .attr('y', yPrice(peakPt.close) - 10)
        .attr('text-anchor', 'middle')
        .attr('class', 'svg-micro')
        .style('fill', 'var(--ink)')
        .style('font-weight', '600')
        .text('Peak $239.24');
    }
    const lastPt = STOCK_SERIES[STOCK_SERIES.length - 1];
    ptsG.append('text')
      .attr('x', xScale(lastPt.date) - 8)
      .attr('y', yPrice(lastPt.close) + 16)
      .attr('text-anchor', 'end')
      .attr('class', 'svg-micro')
      .style('fill', 'var(--violet-ink)')
      .style('font-weight', '600')
      .text('$150.96 (−13.1%)');

    /* Interactive Bisector Crosshair Across All 35 Price Points */
    const crossLine = svg.append('line')
      .attr('y1', padT)
      .attr('y2', h - padB)
      .attr('stroke', 'var(--ink)')
      .attr('stroke-width', 1)
      .attr('stroke-dasharray', '3 3')
      .style('opacity', 0)
      .style('pointer-events', 'none');

    const crossDot = svg.append('circle')
      .attr('r', 5)
      .attr('fill', 'var(--violet)')
      .attr('stroke', 'var(--paper)')
      .attr('stroke-width', 2)
      .style('opacity', 0)
      .style('pointer-events', 'none');

    const bisectDate = d3.bisector<StockPoint, Date>(d => d.date).center;
    const hitOverlay = svg.append('rect')
      .attr('x', padL)
      .attr('y', padT)
      .attr('width', Math.max(10, w - padL - padR))
      .attr('height', h - padT - padB)
      .attr('fill', 'transparent')
      .style('cursor', 'crosshair');

    const overlayNode = hitOverlay.node();
    if (overlayNode) {
      hitOverlay
        .on('pointermove', (ev: PointerEvent) => {
          const [mx] = d3.pointer(ev, overlayNode);
          const hoveredDate = xScale.invert(mx);
          const idx = bisectDate(STOCK_SERIES, hoveredDate);
          const pt = STOCK_SERIES[Math.max(0, Math.min(STOCK_SERIES.length - 1, idx))];
          const cx = xScale(pt.date);
          const cy = yPrice(pt.close);
          crossLine.attr('x1', cx).attr('x2', cx).style('opacity', 1);
          crossDot.attr('cx', cx).attr('cy', cy).style('opacity', 1);

          const novMatch = NOV_DERIVATIVES.find(n => n.dateStr === pt.dateStr);
          const derivSuffix = novMatch
            ? ` · Puts ${fmtNum(novMatch.putM, 2)}m / Calls ${fmtNum(novMatch.callM, 2)}m · Net Fut ${novMatch.futuresNetBn >= 0 ? '+' : '−'}$${fmtNum(Math.abs(novMatch.futuresNetBn), 1)}bn`
            : '';

          showTip(crossDot.node() || overlayNode, {
            cat: `NVDA · ${pt.label} 2026`,
            val: `$${fmtNum(pt.close, 2)} close`,
            sub: (pt.event || 'Weekly/daily close') + derivSuffix
          }, ev);
        })
        .on('pointerleave', () => {
          crossLine.style('opacity', 0);
          crossDot.style('opacity', 0);
          hideTip();
        });
    }
  }

  /* D3 Renderer B: First Two Weeks of November (Nov 2 – Nov 18) Futures Selling & Put/Call Options */
  function renderDerivChart(): void {
    if (!derivHost) return;
    const w = Math.max(300, derivHost.clientWidth || 880);
    const compact = w < 560;
    const h = compact ? 310 : 350;
    const padL = 48;
    const padR = compact ? 42 : 54;
    const padT = 36;
    const padB = 46;

    derivHost.innerHTML = '';

    const svg = d3.select(derivHost)
      .append('svg')
      .attr('viewBox', `0 0 ${w} ${h}`)
      .attr('role', 'group')
      .attr('aria-label', 'D3 chart of NVDA first two weeks of November 2026 put and call options volume and futures net selling')
      .style('width', '100%')
      .style('height', 'auto')
      .style('display', 'block')
      .style('overflow', 'visible');

    const xBand = d3.scaleBand<string>()
      .domain(NOV_DERIVATIVES.map(d => d.short))
      .range([padL, w - padR])
      .paddingInner(0.24)
      .paddingOuter(0.12);

    const gridG = svg.append('g');
    const barsG = svg.append('g');
    const lineG = svg.append('g');
    const hitsG = svg.append('g');

    // Week group brackets at top
    const w1Start = xBand('02 Nov') ?? padL;
    const w1End = (xBand('06 Nov') ?? padL) + xBand.bandwidth();
    const w2Start = xBand('09 Nov') ?? padL;
    const w2End = (xBand('13 Nov') ?? padL) + xBand.bandwidth();
    const w3Start = xBand('16 Nov') ?? padL;
    const w3End = (xBand('18 Nov') ?? padL) + xBand.bandwidth();

    const brackets = [
      { x0: w1Start, x1: w1End, label: compact ? 'Nov Wk 1' : 'Week 1 · Nov 2–6', accent: false },
      { x0: w2Start, x1: w2End, label: compact ? 'Wk 2 · Resignation' : 'Week 2 · Nov 9–13 (Resignation Shock)', accent: true },
      { x0: w3Start, x1: w3End, label: compact ? 'Nov 16–18' : 'Mid-Nov · 16–18', accent: false }
    ];

    brackets.forEach(b => {
      gridG.append('line')
        .attr('x1', b.x0).attr('x2', b.x1)
        .attr('y1', 22).attr('y2', 22)
        .attr('stroke', b.accent ? 'var(--violet)' : 'var(--rule)')
        .attr('stroke-width', b.accent ? 2 : 1);
      gridG.append('text')
        .attr('x', (b.x0 + b.x1) / 2)
        .attr('y', 14)
        .attr('text-anchor', 'middle')
        .attr('class', 'svg-micro')
        .style('fill', b.accent ? 'var(--violet-ink)' : 'var(--ink-3)')
        .style('font-weight', b.accent ? '600' : '400')
        .text(b.label);
    });

    if (derivMode === 'combined' || derivMode === 'options') {
      const yOpt = d3.scaleLinear()
        .domain([0, 6.0])
        .range([h - padB, padT]);

      [0, 1.5, 3.0, 4.5, 6.0].forEach(t => {
        const y = yOpt(t);
        gridG.append('line')
          .attr('x1', padL).attr('x2', w - padR)
          .attr('y1', y).attr('y2', y)
          .attr('stroke', t === 0 ? 'var(--ink)' : 'var(--rule)')
          .attr('stroke-width', t === 0 ? 1.5 : 1);
        gridG.append('text')
          .attr('x', padL - 6).attr('y', y + 4)
          .attr('text-anchor', 'end')
          .attr('class', 'svg-micro')
          .text(`${fmtNum(t, 1)}m`);
      });

      const bw = xBand.bandwidth();
      const halfW = Math.max(3, (bw - 2) / 2);

      NOV_DERIVATIVES.forEach(d => {
        const bx = xBand(d.short) ?? padL;
        // Call bar (series B / cobalt in Swiss Poster)
        const callTop = yOpt(d.callM);
        barsG.append('rect')
          .attr('x', bx)
          .attr('y', callTop)
          .attr('width', halfW)
          .attr('height', Math.max(1, (h - padB) - callTop))
          .attr('fill', 'var(--vermilion)');

        // Put bar (series A / vermilion in Swiss Poster)
        const putTop = yOpt(d.putM);
        barsG.append('rect')
          .attr('x', bx + halfW + 2)
          .attr('y', putTop)
          .attr('width', halfW)
          .attr('height', Math.max(1, (h - padB) - putTop))
          .attr('fill', 'var(--violet)');
      });

      if (derivMode === 'combined') {
        // Right axis: Net Institutional Futures Flow ($bn, -18 to +4)
        const yFutNet = d3.scaleLinear()
          .domain([-18, 6])
          .range([h - padB, padT]);

        [-18, -12, -6, 0, 6].forEach(ft => {
          gridG.append('text')
            .attr('x', w - padR + 6)
            .attr('y', yFutNet(ft) + 4)
            .attr('text-anchor', 'start')
            .attr('class', 'svg-micro')
            .style('fill', ft < 0 ? 'var(--ink-2)' : 'var(--ink-3)')
            .text(`${ft >= 0 ? '+' : '−'}$${Math.abs(ft)}bn`);
        });

        // Zero futures flow hairline
        gridG.append('line')
          .attr('x1', padL).attr('x2', w - padR)
          .attr('y1', yFutNet(0)).attr('y2', yFutNet(0))
          .attr('stroke', 'var(--ink-3)')
          .attr('stroke-width', 1)
          .attr('stroke-dasharray', '3 3');

        const futLine = d3.line<NovDerivDay>()
          .x(d => (xBand(d.short) ?? padL) + bw / 2)
          .y(d => yFutNet(d.futuresNetBn))
          .curve(d3.curveMonotoneX);

        lineG.append('path')
          .datum(NOV_DERIVATIVES)
          .attr('d', futLine)
          .attr('fill', 'none')
          .attr('stroke', 'var(--ink)')
          .attr('stroke-width', 2);

        NOV_DERIVATIVES.forEach(d => {
          const cx = (xBand(d.short) ?? padL) + bw / 2;
          const cy = yFutNet(d.futuresNetBn);
          lineG.append('rect')
            .attr('x', cx - 3.5)
            .attr('y', cy - 3.5)
            .attr('width', 7)
            .attr('height', 7)
            .attr('fill', d.futuresNetBn <= -10 ? 'var(--violet)' : 'var(--ink)')
            .attr('stroke', 'var(--paper)')
            .attr('stroke-width', 1.2);
        });
      } else {
        // 'options' mode: overlay Put/Call Volume Ratio (0.4 to 1.4)
        const yPC = d3.scaleLinear()
          .domain([0.4, 1.4])
          .range([h - padB, padT]);

        [0.4, 0.8, 1.0, 1.2, 1.4].forEach(rt => {
          gridG.append('text')
            .attr('x', w - padR + 6)
            .attr('y', yPC(rt) + 4)
            .attr('text-anchor', 'start')
            .attr('class', 'svg-micro')
            .text(`${fmtNum(rt, 1)}×`);
        });

        // Parity 1.0x line
        gridG.append('line')
          .attr('x1', padL).attr('x2', w - padR)
          .attr('y1', yPC(1.0)).attr('y2', yPC(1.0))
          .attr('stroke', 'var(--ink-3)')
          .attr('stroke-width', 1)
          .attr('stroke-dasharray', '4 3');

        const pcLine = d3.line<NovDerivDay>()
          .x(d => (xBand(d.short) ?? padL) + bw / 2)
          .y(d => yPC(d.pcRatio))
          .curve(d3.curveMonotoneX);

        lineG.append('path')
          .datum(NOV_DERIVATIVES)
          .attr('d', pcLine)
          .attr('fill', 'none')
          .attr('stroke', 'var(--ink)')
          .attr('stroke-width', 2);

        NOV_DERIVATIVES.forEach(d => {
          const cx = (xBand(d.short) ?? padL) + bw / 2;
          const cy = yPC(d.pcRatio);
          lineG.append('circle')
            .attr('cx', cx)
            .attr('cy', cy)
            .attr('r', 4)
            .attr('fill', d.pcRatio >= 1.0 ? 'var(--violet)' : 'var(--paper)')
            .attr('stroke', 'var(--ink)')
            .attr('stroke-width', 1.8);
        });
      }
    } else {
      // 'futures' mode: Gross Futures Volume ($bn, 0..60) + Net Selling ($bn, -20..5)
      const yGross = d3.scaleLinear()
        .domain([0, 60])
        .range([h - padB, padT]);
      const yNet = d3.scaleLinear()
        .domain([-20, 5])
        .range([h - padB, padT]);

      [0, 15, 30, 45, 60].forEach(t => {
        const y = yGross(t);
        gridG.append('line')
          .attr('x1', padL).attr('x2', w - padR)
          .attr('y1', y).attr('y2', y)
          .attr('stroke', t === 0 ? 'var(--ink)' : 'var(--rule)')
          .attr('stroke-width', t === 0 ? 1.5 : 1);
        gridG.append('text')
          .attr('x', padL - 6).attr('y', y + 4)
          .attr('text-anchor', 'end')
          .attr('class', 'svg-micro')
          .text(`$${t}bn`);
      });

      [-20, -15, -10, -5, 0, 5].forEach(nt => {
        gridG.append('text')
          .attr('x', w - padR + 6)
          .attr('y', yNet(nt) + 4)
          .attr('text-anchor', 'start')
          .attr('class', 'svg-micro')
          .text(`${nt >= 0 ? '+' : '−'}$${Math.abs(nt)}bn`);
      });

      gridG.append('line')
        .attr('x1', padL).attr('x2', w - padR)
        .attr('y1', yNet(0)).attr('y2', yNet(0))
        .attr('stroke', 'var(--ink-3)')
        .attr('stroke-width', 1)
        .attr('stroke-dasharray', '3 3');

      const bw = xBand.bandwidth();
      NOV_DERIVATIVES.forEach(d => {
        const bx = xBand(d.short) ?? padL;
        const gTop = yGross(d.futuresGrossBn);
        barsG.append('rect')
          .attr('x', bx)
          .attr('y', gTop)
          .attr('width', bw)
          .attr('height', Math.max(1, (h - padB) - gTop))
          .attr('fill', d.futuresNetBn <= -10 ? 'var(--violet-tint)' : 'var(--neutral-data)')
          .attr('stroke', d.futuresNetBn <= -10 ? 'var(--violet)' : 'var(--rule)')
          .attr('stroke-width', 1);
      });

      const netLine = d3.line<NovDerivDay>()
        .x(d => (xBand(d.short) ?? padL) + bw / 2)
        .y(d => yNet(d.futuresNetBn))
        .curve(d3.curveMonotoneX);

      lineG.append('path')
        .datum(NOV_DERIVATIVES)
        .attr('d', netLine)
        .attr('fill', 'none')
        .attr('stroke', 'var(--violet)')
        .attr('stroke-width', 2.4);

      NOV_DERIVATIVES.forEach(d => {
        const cx = (xBand(d.short) ?? padL) + bw / 2;
        const cy = yNet(d.futuresNetBn);
        lineG.append('rect')
          .attr('x', cx - 4).attr('y', cy - 4)
          .attr('width', 8).attr('height', 8)
          .attr('fill', d.futuresNetBn < 0 ? 'var(--violet)' : 'var(--vermilion)')
          .attr('stroke', 'var(--paper)')
          .attr('stroke-width', 1.2);
      });
    }

    // X-axis labels & interactive keyboard-focusable column hits
    const bw = xBand.bandwidth();
    const hitNodes: SVGRectElement[] = [];

    NOV_DERIVATIVES.forEach((d, idx) => {
      const bx = xBand(d.short) ?? padL;
      const cx = bx + bw / 2;

      if (!compact || idx % 2 === 0 || idx === NOV_DERIVATIVES.length - 1) {
        gridG.append('text')
          .attr('x', cx)
          .attr('y', h - padB + 18)
          .attr('text-anchor', 'middle')
          .attr('class', 'svg-micro')
          .style('font-weight', d.short === '11 Nov' || d.short === '12 Nov' ? '600' : '400')
          .text(compact ? d.short.replace(' Nov', '') : d.short);
      }

      gridG.append('text')
        .attr('x', cx)
        .attr('y', h - padB + 32)
        .attr('text-anchor', 'middle')
        .attr('class', 'svg-micro')
        .style('font-size', '9.5px')
        .style('fill', 'var(--ink-3)')
        .text(!compact || idx % 2 === 0 ? `$${Math.round(d.close)}` : '');

      const hit = hitsG.append('rect')
        .attr('x', bx - 2)
        .attr('y', padT)
        .attr('width', bw + 4)
        .attr('height', h - padT - padB)
        .attr('fill', 'transparent')
        .attr('tabindex', 0)
        .attr('role', 'img')
        .attr('aria-label', `${d.short} 2026 (NVDA $${fmtNum(d.close, 2)}): Calls ${fmtNum(d.callM, 2)}m, Puts ${fmtNum(d.putM, 2)}m (P/C ${fmtNum(d.pcRatio, 2)}), Gross futures $${fmtNum(d.futuresGrossBn, 1)}bn, Net futures ${d.futuresNetBn >= 0 ? '+' : '−'}$${fmtNum(Math.abs(d.futuresNetBn), 1)}bn`)
        .style('cursor', 'pointer');

      const info: TooltipPayload = {
        cat: `${d.short} 2026 · NVDA $${fmtNum(d.close, 2)} (${d.weekGroup})`,
        val: `Puts ${fmtNum(d.putM, 2)}m · Calls ${fmtNum(d.callM, 2)}m (P/C ${fmtNum(d.pcRatio, 2)}×)`,
        sub: `Futures $${fmtNum(d.futuresGrossBn, 1)}bn gross (${d.futuresNetBn >= 0 ? '+' : '−'}$${fmtNum(Math.abs(d.futuresNetBn), 1)}bn net) · Est. 10b5-1: ${fmtNum(d.buybackEstM, 1)}m sh`
      };
      const node = hit.node();
      if (node) {
        hitNodes.push(node);
        hit
          .on('pointerenter', (ev: PointerEvent) => showTip(node, info, ev))
          .on('pointermove', (ev: PointerEvent) => showTip(node, info, ev))
          .on('pointerleave', () => hideTip())
          .on('focus', () => showTip(node, info))
          .on('blur', () => hideTip())
          .on('keydown', (ev: KeyboardEvent) => {
            if (ev.key === 'ArrowRight') {
              ev.preventDefault();
              hitNodes[(idx + 1) % hitNodes.length]?.focus();
            } else if (ev.key === 'ArrowLeft') {
              ev.preventDefault();
              hitNodes[(idx - 1 + hitNodes.length) % hitNodes.length]?.focus();
            }
          });
      }
    });
  }

  /* Wire controls */
  if (sliderEl) {
    sliderEl.addEventListener('input', () => {
      trancheBn = parseFloat(sliderEl.value);
      document.querySelectorAll('[data-bb-preset]').forEach(b => {
        const pv = parseFloat(b.getAttribute('data-bb-preset') || '0');
        b.setAttribute('aria-pressed', String(Math.abs(pv - trancheBn) < 0.05));
      });
      updateCalculatorReadouts();
      renderPriceChart();
    });
  }

  document.querySelectorAll('[data-bb-preset]').forEach(btn => {
    btn.addEventListener('click', () => {
      trancheBn = parseFloat(btn.getAttribute('data-bb-preset') || '4.72');
      if (sliderEl) sliderEl.value = String(trancheBn);
      document.querySelectorAll('[data-bb-preset]').forEach(b => b.setAttribute('aria-pressed', String(b === btn)));
      updateCalculatorReadouts();
      renderPriceChart();
    });
  });

  document.querySelectorAll('[data-bb-exec]').forEach(btn => {
    btn.addEventListener('click', () => {
      execBasis = (btn.getAttribute('data-bb-exec') as ExecBasis) || 'vwap';
      document.querySelectorAll('[data-bb-exec]').forEach(b => b.setAttribute('aria-pressed', String(b === btn)));
      updateCalculatorReadouts();
      renderPriceChart();
    });
  });

  document.querySelectorAll('[data-bb-bench]').forEach(btn => {
    btn.addEventListener('click', () => {
      benchKey = (btn.getAttribute('data-bb-bench') as BenchmarkKey) || 'resignation';
      document.querySelectorAll('[data-bb-bench]').forEach(b => b.setAttribute('aria-pressed', String(b === btn)));
      updateCalculatorReadouts();
      renderPriceChart();
    });
  });

  const chkBuybacks = document.getElementById('toggleLayerBuybacks') as HTMLInputElement | null;
  const chkWedge = document.getElementById('toggleLayerWedge') as HTMLInputElement | null;
  const chkPulse = document.getElementById('toggleLayerPulse') as HTMLInputElement | null;

  chkBuybacks?.addEventListener('change', () => {
    showBuybacks = chkBuybacks.checked;
    renderPriceChart();
  });
  chkWedge?.addEventListener('change', () => {
    showSavingsWedge = chkWedge.checked;
    renderPriceChart();
  });
  chkPulse?.addEventListener('change', () => {
    showNovPulse = chkPulse.checked;
    renderPriceChart();
  });

  document.querySelectorAll('[data-deriv-mode]').forEach(btn => {
    btn.addEventListener('click', () => {
      derivMode = (btn.getAttribute('data-deriv-mode') as DerivMode) || 'combined';
      document.querySelectorAll('[data-deriv-mode]').forEach(b => b.setAttribute('aria-pressed', String(b === btn)));
      renderDerivChart();
      derivCapApi?.refreshTable();
    });
  });

  const roPrice = new ResizeObserver(() => requestAnimationFrame(renderPriceChart));
  const roDeriv = new ResizeObserver(() => requestAnimationFrame(renderDerivChart));
  roPrice.observe(priceHost);
  roDeriv.observe(derivHost);

  updateCalculatorReadouts();
  renderPriceChart();
  renderDerivChart();
  priceCapApi?.refreshTable();
}

/* ============================================================================
   PART 2: D3 'EXTRAPOLATED EXPOSURE' OVERLAY ON SECTION 06 (#chart05a)
   Projects Q4 2026 13F trajectory shifts driven by circular GPU demand
   ============================================================================ */
function initSection06ExtrapolatedOverlay(): void {
  const lineHost = document.getElementById('chart05a');
  const toggleInput = document.getElementById('regExtrapToggle') as HTMLInputElement | null;
  if (!lineHost) return;

  let showExtrap = true;

  interface ExtrapNode {
    year: number;
    base: number;
    bull: number;
    floor: number;
    label: string;
  }

  const extrapSeries: ExtrapNode[] = [
    { year: 2026.75, base: 48.33, bull: 48.33, floor: 48.33, label: 'Q3 26 Actual ($48.33bn)' },
    { year: 2026.90, base: 50.40, bull: 52.80, floor: 47.10, label: 'Mid-Q4 26E Circular Ramp' },
    { year: 2027.05, base: 52.60, bull: 56.90, floor: 46.20, label: 'Q4 26E Extrapolated Exposure' }
  ];

  function injectOverlay(): void {
    if (!lineHost) return;
    const svgNode = lineHost.querySelector('svg');
    if (!svgNode) return;

    const svgSel = d3.select(svgNode);
    svgSel.selectAll('.d3-extrap-group').remove();
    if (!showExtrap) return;

    const vb = (svgNode.getAttribute('viewBox') || '0 0 540 264').split(/\s+/).map(Number);
    const w = vb[2] || 540;
    const h = vb[3] || 264;
    const padL = 46;
    const padR = w < 440 ? 84 : 88;
    const padT = 24;
    const padB = 30;

    // Match #chart05a's exact coordinate system: year [2021..2026.9] -> [padL..w-padR], value [0..65] -> [h-padB..padT]
    const xScale = d3.scaleLinear().domain([2021, 2026.9]).range([padL, w - padR]);
    const yScale = d3.scaleLinear().domain([0, 65]).range([h - padB, padT]);

    const g = svgSel.append('g').attr('class', 'd3-extrap-group');

    const fanArea = d3.area<ExtrapNode>()
      .x(d => xScale(d.year))
      .y0(d => yScale(d.floor))
      .y1(d => yScale(d.bull))
      .curve(d3.curveMonotoneX);

    g.append('path')
      .datum(extrapSeries)
      .attr('d', fanArea)
      .attr('fill', 'var(--vermilion)')
      .attr('fill-opacity', 0.14);

    const baseLine = d3.line<ExtrapNode>()
      .x(d => xScale(d.year))
      .y(d => yScale(d.base))
      .curve(d3.curveMonotoneX);

    g.append('path')
      .datum(extrapSeries)
      .attr('d', baseLine)
      .attr('fill', 'none')
      .attr('stroke', 'var(--vermilion)')
      .attr('stroke-width', 2.2)
      .attr('stroke-dasharray', '5 3');

    const endPt = extrapSeries[extrapSeries.length - 1];
    const ex = xScale(endPt.year);
    const ey = yScale(endPt.base);

    const endDot = g.append('circle')
      .attr('cx', ex)
      .attr('cy', ey)
      .attr('r', 4.5)
      .attr('fill', 'var(--paper)')
      .attr('stroke', 'var(--vermilion)')
      .attr('stroke-width', 2)
      .attr('tabindex', 0)
      .attr('role', 'img')
      .attr('aria-label', 'Q4 2026 Extrapolated Exposure: $52.60bn base ($46.20bn floor to $56.90bn bull) driven by CoreWeave, Nebius and SpaceX/xAI circular GPU demand')
      .style('cursor', 'pointer');

    g.append('text')
      .attr('x', ex + 6)
      .attr('y', ey - 8)
      .attr('class', 'svg-micro')
      .style('fill', 'var(--vermilion-ink)')
      .style('font-weight', '600')
      .text('Q4E $52.6bn');

    const info: TooltipPayload = {
      cat: 'D3 Extrapolated Exposure · Q4 2026E',
      val: '$52.60bn Base (+8.8% vs Q3)',
      sub: 'Range $46.2bn–$56.9bn · Models CRWV/NBIS/SPCX circular GPU cluster ramp'
    };
    const dotNode = endDot.node();
    if (dotNode) {
      endDot
        .on('pointerenter', (ev: PointerEvent) => showTip(dotNode, info, ev))
        .on('pointermove', (ev: PointerEvent) => showTip(dotNode, info, ev))
        .on('pointerleave', () => hideTip())
        .on('focus', () => showTip(dotNode, info))
        .on('blur', () => hideTip());
    }
  }

  toggleInput?.addEventListener('change', () => {
    showExtrap = toggleInput.checked;
    injectOverlay();
  });

  const ro = new ResizeObserver(() => {
    requestAnimationFrame(() => requestAnimationFrame(injectOverlay));
  });
  ro.observe(lineHost);
  requestAnimationFrame(injectOverlay);
}

/* Boot once DOM and main inline script have initialized */
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => {
    initSpread02MarketBuyback();
    initSection06ExtrapolatedOverlay();
  });
} else {
  initSpread02MarketBuyback();
  initSection06ExtrapolatedOverlay();
}
