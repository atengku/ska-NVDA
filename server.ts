import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import express, { type Request, type Response } from 'express';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

const rootDir = dirname(fileURLToPath(import.meta.url));
const isProd = process.env.NODE_ENV === 'production';
const PORT = 3000;

interface PodcastTurn {
  speaker: 'Maya' | 'Devon';
  text: string;
  sectionId: string;
}

interface PodcastEpisodeDef {
  id: string;
  epNum: string;
  sectionId: string;
  title: string;
  subtitle: string;
  durationHint: string;
  sections: string[];
  turns: PodcastTurn[];
}

interface NarrationChapterDef {
  id: string;
  num: string;
  title: string;
  subtitle: string;
  script: string;
}

interface LiveBuybackContext {
  trancheLabel?: string;
  savedLabel?: string;
  sharesLabel?: string;
  discountLabel?: string;
  remainingLabel?: string;
}

const VALID_VOICES = new Set(['Kore', 'Puck', 'Fenrir', 'Charon', 'Zephyr']);

const REPORT_FACTS_BRIEF = `
NVIDIA Q3 2026 SEC FORM 13F & NOVEMBER 2026 MARKET / BUYBACK FACTS:
- Q3 2026 Form 13F-HR (period ended 30 Sep 2026, filed 16 Nov 2026): $48.33 billion across 8 active public equity positions (down $15.11bn from Q2 2026 peak of $63.44bn, largely from Q3 repricing & CoreWeave/neocloud volatility).
- Top two holdings equal 80.8% of the book: SpaceX / xAI ($19.67bn, 40.7%) and Intel Corp. ($19.38bn, 40.1%).
- Direct GPU neocloud equity: CoreWeave ($3.63bn) and Nebius ($0.76bn) = $4.39bn combined. Circular GPU customer-financing risk: CoreWeave leases Nvidia Blackwell/Rubin clusters and uses GPUs/equity in financing loops.
- Other active holdings: Optical & EDA chokepoints Coherent ($2.41bn) and Synopsys ($1.84bn), plus smaller strategic stakes.
- 8 exited 2023–2025 positions (50% cycle turnover): Arm Holdings, SoundHound AI, Serve Robotics, Nano-X Imaging, Applied Digital, Recursion Pharmaceuticals, WeRide, and TuSimple/other legacy bets.
- D3 Extrapolated Q4 2026E 13F Exposure: $52.60bn base case ($46.20bn floor to $56.90bn bull) driven by CoreWeave, Nebius, and SpaceX/xAI cluster ramps.
- NVDA Share Price (Late June to 18 Nov 2026): 26 Jun $198.40 -> 30 Jun $199.87 -> 31 Jul $200.53 -> 31 Aug $220.78 -> 30 Sep $228.38 -> 6 Oct all-time closing peak $239.24 ($243.37 intraday) -> 30 Oct $204.64 -> 11 Nov $173.73 (CEO Jensen Huang resigns effective EOD; official announcement 12 Nov naming CFO Colette Kress Interim CEO and Harvey C. Jones Independent Chair) -> 12 Nov $166.19 -> 13 Nov $162.85 -> 16 Nov $156.14 -> 18 Nov $150.96 close ($148.80 low, -13.1% since Nov 11 and -36.9% off Oct 6 peak).
- FY27 Share Buyback Plan: Q2 FY27 spent $19.70bn retiring 94.0m shares at $209.57 VWAP. Sep 2026 board added a U.S.-record +$150bn authorization lifting total pool to $235bn. Q3 FY27 spent $22.00bn (~99.4m shares at $221.33 VWAP), leaving $227.30bn remaining authorization entering November.
- Post-Resignation Buyback Savings: Over the first 5 sessions (12–18 Nov), accelerated Rule 10b5-1 execution spent ~$4.72bn retiring ~30.0m shares at $157.48 VWAP — saving $487.4m directly vs the 11 Nov $173.73 close (+2.81m bonus shares), or $683.1m at the 18 Nov $150.96 spot close (-$22.77/sh or -13.1%), and $1.91bn vs Q3's $221.33 VWAP. On a full $24bn Q4 tranche, the dip saves $2.48bn at $157.48 VWAP (+14.27m bonus shares) or $3.62bn at $150.96 spot (+20.84m bonus shares) vs 11 Nov.
- First Two Weeks of November Options & Futures Flow: Week 1 (Nov 2–6) saw macro de-risking on Nov 5 (2.98m puts vs 3.10m calls, 0.96x P/C, -$8.9bn net futures selling). Week 2 (Nov 9–13 resignation shock) spiked Put/Call above parity on Nov 10 (1.04x) and peaked Nov 12 at 5.23m puts vs 4.15m calls (1.26x P/C), $52.4bn gross futures volume, and -$16.8bn net institutional futures selling (-$11.9bn follow-through Nov 13). By Nov 16–18, 10b5-1 buybacks (~6.4m–6.6m shares/day) absorbed supply and OTM call buying rebounded to 3.95m calls vs 2.80m puts (0.71x P/C).
`.trim();

const PODCAST_EPISODES: PodcastEpisodeDef[] = [
  {
    id: 'ep-s01',
    epNum: '01',
    sectionId: 's01',
    title: 'Inside the $48.33bn Form 13F Book',
    subtitle: 'Why Nvidia’s public equity portfolio is an industrial lever—with 80.8% concentrated in SpaceX and Intel.',
    durationHint: '~45 sec',
    sections: ['s01'],
    turns: [
      {
        speaker: 'Maya',
        sectionId: 's01',
        text: "Welcome to Analysis with Maya and Devon. <breath> Starting on Spread 1, Nvidia's Q3 2026 Form 13F shows 48.33 billion dollars across eight active public equities—down 15.11 billion from Q2's 63.44 billion peak. Every square on this unit matrix represents 100 million dollars."
      },
      {
        speaker: 'Devon',
        sectionId: 's01',
        text: "|mhm| And notice how unlike a normal corporate treasury this looks. SpaceX sits at 40.7 percent and Intel at 40.1 percent—together that's 80.8 percent of the entire public equity book parked in just two industrial bets."
      },
      {
        speaker: 'Maya',
        sectionId: 's01',
        text: "Plus 4.39 billion in direct GPU neocloud equity across CoreWeave and Nebius, alongside optical and EDA chokepoints Coherent and Synopsys. Flip the matrix grouping buttons above to see how concentrated both origin and liquidity really are."
      }
    ]
  },
  {
    id: 'ep-s01b',
    epNum: '02',
    sectionId: 's01b',
    title: 'Huang Resignation, Buyback Dip Savings & Nov Options',
    subtitle: 'NVDA’s drop from $239.24 to $150.96, how the dip supercharges the $235bn buyback pool, and the Nov 12 put/futures shock.',
    durationHint: '~1 min',
    sections: ['s01b'],
    turns: [
      {
        speaker: 'Devon',
        sectionId: 's01b',
        text: "Spread 2 is where the November market drama hits. <breath> Late June started at 198.40, Q2 buybacks retired 94 million shares at 209.57, and Q3 spent 22 billion at a steep 221.33 average as NVDA hit its 239.24 record close on October 6."
      },
      {
        speaker: 'Maya',
        sectionId: 's01b',
        text: "Then CEO Jensen Huang resigned effective November 11 at 173.73, with Colette Kress named Interim CEO on November 12. By November 18, NVDA closed at 150.96—down 13.1 percent post-resignation."
      },
      {
        speaker: 'Devon',
        sectionId: 's01b',
        text: "|yeah| Look at Figure 2B on November 12: 52.4 billion in gross futures volume, 16.8 billion of net institutional futures selling, and 5.23 million puts—a 1.26 put-call ratio. Yet Nvidia entered November with 227.3 billion in remaining buyback authorization after September's record 150 billion expansion."
      },
      {
        speaker: 'Maya',
        sectionId: 's01b',
        text: "Buying 30 million shares across November 12 to 18 at a 157.48 VWAP saved 487.4 million dollars versus November 11—and 1.91 billion versus Q3's buyback average. On a full 24 billion Q4 tranche at 150.96, that dip saves 3.62 billion dollars and retires 20.8 million bonus shares."
      }
    ]
  },
  {
    id: 'ep-s02',
    epNum: '03',
    sectionId: 's02',
    title: 'AI Stack Chokepoints: Compute, Foundry & Optics',
    subtitle: 'Mapping where Nvidia puts balance-sheet capital across orbital compute, x86 foundry, neoclouds, and silicon design.',
    durationHint: '~40 sec',
    sections: ['s02'],
    turns: [
      {
        speaker: 'Maya',
        sectionId: 's02',
        text: "On Spread 3, we strip away company names and look at the AI infrastructure stack. <breath> Nvidia isn't buying consumer AI apps anymore—nearly every dollar is aimed at physical bottlenecks."
      },
      {
        speaker: 'Devon',
        sectionId: 's02',
        text: "|mhm| Frontier orbital and model compute through SpaceX and xAI, domestic wafer and x86 packaging capacity via Intel, dedicated GPU leasing capacity through CoreWeave and Nebius, and the optical interconnect plus EDA layer through Coherent and Synopsys."
      },
      {
        speaker: 'Maya',
        sectionId: 's02',
        text: "Click any stack tier in the table below to cross-highlight how each physical bottleneck maps back to the headline 48.33 billion dollar allocation."
      }
    ]
  },
  {
    id: 'ep-s03',
    epNum: '04',
    sectionId: 's03',
    title: 'QoQ Rebalancing: Inside the $15.11bn Pullback',
    subtitle: 'Separating Q3 mark-to-market repricing in core anchors from clean full exits in legacy AI bets.',
    durationHint: '~40 sec',
    sections: ['s03'],
    turns: [
      {
        speaker: 'Devon',
        sectionId: 's03',
        text: "Spread 4 answers the first question every PM asks: did Nvidia dump 15 billion dollars of stock in Q3? <breath> Look at the dumbbell shift—the short answer is no."
      },
      {
        speaker: 'Maya',
        sectionId: 's03',
        text: "Exactly. The drop from 63.44 billion in Q2 to 48.33 billion in Q3 was overwhelmingly high-beta repricing across core holdings rather than panic selling. Nvidia kept its core share counts anchored even as market valuations compressed."
      },
      {
        speaker: 'Devon',
        sectionId: 's03',
        text: "|yeah| Contrast that with the prior year, where Nvidia cleanly exited smaller narrative names. Holding through Q3 volatility shows these stakes are strategic partnerships, not tactical trades."
      }
    ]
  },
  {
    id: 'ep-s04',
    epNum: '05',
    sectionId: 's04',
    title: 'Rotation Posture & Conviction Boundaries',
    subtitle: 'How capital discipline tightened from 16 tracked issuers down to 8 high-conviction industrial anchors.',
    durationHint: '~40 sec',
    sections: ['s04'],
    turns: [
      {
        speaker: 'Maya',
        sectionId: 's04',
        text: "Spread 5 highlights Nvidia's portfolio posture across the full 16-issuer history. <breath> Eight active positions remain, and eight earlier positions were fully monetized—a crisp 50 percent cycle turnover."
      },
      {
        speaker: 'Devon',
        sectionId: 's04',
        text: "Think about what got rotated out: Arm Holdings, SoundHound AI, Serve Robotics, Nano-X, Applied Digital, Recursion. Those were early ecosystem flags. The eight names left standing each carry multi-billion-dollar supply-chain weight."
      },
      {
        speaker: 'Maya',
        sectionId: 's04',
        text: "It's a classic barbell of conviction—tiny experimental tickets get harvested into strength, while foundry, neocloud, and optical anchors stay locked on the balance sheet."
      }
    ]
  },
  {
    id: 'ep-s05',
    epNum: '06',
    sectionId: 's05',
    title: 'Deal Timeline (2021–2026) & Q4E $52.6bn Path',
    subtitle: 'From an $80m 2021 footnote to a $63.44bn peak—plus our D3 Q4 2026 extrapolated circular GPU trajectory.',
    durationHint: '~45 sec',
    sections: ['s05'],
    turns: [
      {
        speaker: 'Devon',
        sectionId: 's05',
        text: "Spread 6 puts the five-year explosion in perspective. <breath> Back in 2021, Nvidia's entire 13F was an 80 million dollar footnote. By Q4 2023 it was 230 million. Then came the hyperscale equity wave straight to 63.44 billion in Q2 2026."
      },
      {
        speaker: 'Maya',
        sectionId: 's05',
        text: "And look at the dashed D3 Extrapolated Exposure path extending right off Q3's 48.33 billion mark. Even after the Q3 breather, circular Blackwell and Rubin cluster ramps at CoreWeave, Nebius, and SpaceX project Q4 2026 toward a 52.6 billion base case."
      },
      {
        speaker: 'Devon',
        sectionId: 's05',
        text: "|mhm| Toggle the Q4E Extrapolated checkbox to compare the 46.2 billion downside floor against the 56.9 billion bull corridor, and click any milestone square on the timeline below to inspect each catalyst."
      }
    ]
  },
  {
    id: 'ep-s06',
    epNum: '07',
    sectionId: 's06',
    title: 'Quarterly Capital Stack Transformation',
    subtitle: 'Tracking how sector weights migrated from early biotech and voice AI to mega-cap compute infrastructure.',
    durationHint: '~40 sec',
    sections: ['s06'],
    turns: [
      {
        speaker: 'Maya',
        sectionId: 's06',
        text: "Spread 7 shows the structural metamorphosis quarter by quarter. <breath> In 2023 and early 2024, Nvidia's 13F looked like a thematic AI venture sleeve—biotech drug discovery, voice recognition, autonomous robotics."
      },
      {
        speaker: 'Devon',
        sectionId: 's06',
        text: "|yeah| Fast-forward into 2025 and 2026 and the vertical columns change color completely. Mega-cap compute, foundry silicon, and GPU cloud balance sheets swallow over 90 percent of total disclosed value."
      },
      {
        speaker: 'Maya',
        sectionId: 's06',
        text: "That shift mirrors Nvidia's own revenue mix—as data center capex scaled into the hundreds of billions, equity investments had to move upstream to secure power, racks, and wafers."
      }
    ]
  },
  {
    id: 'ep-s07',
    epNum: '08',
    sectionId: 's07',
    title: 'Circular GPU Risk Matrix & Vendor Financing Loops',
    subtitle: 'Stress-testing the feedback loop between Nvidia equity stakes, GPU-backed debt, and customer cluster orders.',
    durationHint: '~45 sec',
    sections: ['s07'],
    turns: [
      {
        speaker: 'Devon',
        sectionId: 's07',
        text: "Spread 8 is the risk slide every bear circles in red ink. <breath> CoreWeave and Nebius represent 4.39 billion dollars in direct neocloud equity, and they sit right at the center of the circular GPU debate."
      },
      {
        speaker: 'Maya',
        sectionId: 's07',
        text: "Here's why the matrix lights up: Nvidia invests equity into specialized neoclouds, those customers raise debt collateralized by Nvidia GPUs, and that cash flows right back into Nvidia's data center top line."
      },
      {
        speaker: 'Devon',
        sectionId: 's07',
        text: "|mhm| In a boom, it's a flywheel. In an AI capex slowdown—especially during a CEO transition under Colette Kress—equity valuations and hardware order books get hit simultaneously. That coupling is what the heatmap quantifies."
      }
    ]
  },
  {
    id: 'ep-s08',
    epNum: '09',
    sectionId: 's08',
    title: 'Deal Origin & Liquidity Lock-Up Constraints',
    subtitle: 'Why strategic private-to-public stakes cannot be trimmed like normal liquid equities without signaling risk.',
    durationHint: '~40 sec',
    sections: ['s08'],
    turns: [
      {
        speaker: 'Maya',
        sectionId: 's08',
        text: "Spread 9 asks a practical portfolio question: if Nvidia wanted to raise cash from this 48.33 billion book tomorrow, how much could it actually sell? <breath> Much less than the headline suggests."
      },
      {
        speaker: 'Devon',
        sectionId: 's08',
        text: "Right, because most of these positions didn't come from open-market brokerage purchases. They came from strategic private placements, IPO anchor allocations, and multi-year supply agreements."
      },
      {
        speaker: 'Maya',
        sectionId: 's08',
        text: "Even after formal lock-ups expire, selling a single share of Intel, CoreWeave, or Coherent triggers an immediate Form 13F signal to Wall Street that a strategic partnership might be cooling."
      }
    ]
  },
  {
    id: 'ep-s09',
    epNum: '10',
    sectionId: 's09',
    title: 'Coupling OLS: Stake Size vs Silicon Dependence',
    subtitle: 'What the regression slope proves about Nvidia’s largest checks and commercial GPU supply ties.',
    durationHint: '~40 sec',
    sections: ['s09'],
    turns: [
      {
        speaker: 'Devon',
        sectionId: 's09',
        text: "On Spread 10, we run an ordinary least squares regression plotting dollar stake size against commercial silicon coupling. <breath> And the upward slope tells the entire story mathematically."
      },
      {
        speaker: 'Maya',
        sectionId: 's09',
        text: "|yeah| The bigger the check Nvidia writes, the tighter the commercial hardware dependency. Small legacy bets sat down in the low-coupling quadrant and got exited; multi-billion-dollar survivors cluster straight along the high-coupling trendline."
      },
      {
        speaker: 'Devon',
        sectionId: 's09',
        text: "Hover any bubble to inspect its residual distance from the line—outliers above the slope carry pure strategic optionality, while names tightly hugging the line are pure compute-supply plays."
      }
    ]
  },
  {
    id: 'ep-s10',
    epNum: '11',
    sectionId: 's10',
    title: 'Auditing the Complete 16-Issuer 13F Ledger',
    subtitle: 'Wrapping up with the full sortable audit table—8 active Q3 2026 positions, 8 historical exits, and CSV export.',
    durationHint: '~40 sec',
    sections: ['s10'],
    turns: [
      {
        speaker: 'Maya',
        sectionId: 's10',
        text: "Finally, Spread 11 puts every single number on the table—all 16 tracked public issuers, combining the eight active Q3 2026 Form 13F holdings with all eight 2024 to 2025 exits."
      },
      {
        speaker: 'Devon',
        sectionId: 's10',
        text: "|mhm| You can filter by AI stack tier, sort by dollar exposure or circular risk score, and hit Export CSV if you want to pull the raw audit sheet straight into your own model."
      },
      {
        speaker: 'Maya',
        sectionId: 's10',
        text: "Thanks for listening to Analysis with Maya and Devon. If you want us to unpack a custom scenario—like a 50 billion dollar accelerated buyback or CoreWeave stress test—drop a question in the console below."
      }
    ]
  }
];

const NARRATION_CHAPTERS: NarrationChapterDef[] = [
  {
    id: 's01',
    num: '01',
    title: '13F Portfolio Overview',
    subtitle: '$48.33bn active book across 8 equities and 8 historical exits',
    script:
      "Section one: Public Equity Portfolio Overview. Nvidia's Q3 2026 SEC Form 13F-HR discloses 48.33 billion dollars across eight active public equities, down 15.11 billion from Q2's 63.44 billion peak. Every square in the unit matrix represents 100 million dollars. Notice the extreme concentration: SpaceX and Intel together represent 80.8 percent of the book, while CoreWeave and Nebius anchor 4.39 billion in direct GPU neocloud equity alongside eight exited legacy positions."
  },
  {
    id: 's01b',
    num: '02',
    title: 'NVDA Stock, Buyback Savings & Nov Options',
    subtitle: 'Late Jun – 18 Nov price path, $235bn buyback dip math, and Nov 2–18 derivatives',
    script:
      "Section two: NVDA Share Price, 235 Billion Dollar Buyback Plan, and November Derivatives. From 198.40 in late June, NVDA surged to an October 6 closing peak of 239.24 while Nvidia spent 19.7 billion in Q2 buybacks and 22 billion in Q3, plus expanded its repurchase pool by 150 billion in September to leave 227.3 billion remaining. Following CEO Jensen Huang's November 11 resignation at 173.73, shares dropped 13.1 percent to 150.96 by November 18. Accelerated Rule 10b5-1 bids retiring 30 million shares over five sessions saved 487.4 million dollars versus November 11—absorbing a record 5.23 million puts and 16.8 billion in net institutional futures selling on November 12."
  },
  {
    id: 's02',
    num: '03',
    title: 'AI Stack Exposure Split',
    subtitle: 'Frontier compute, x86 foundry, neoclouds, and optical/EDA',
    script:
      "Section three breaks down the 48.33 billion dollar portfolio by AI stack layer. Rather than passive treasury indexing, Nvidia concentrates equity into four strategic chokepoints: orbital and frontier compute via SpaceX and xAI, domestic foundry and x86 silicon via Intel, dedicated GPU neoclouds via CoreWeave and Nebius, and optical interconnect plus chip design software via Coherent and Synopsys."
  },
  {
    id: 's03',
    num: '04',
    title: 'Quarter-over-Quarter Rebalancing',
    subtitle: 'Q2 $63.44bn peak to Q3 $48.33bn repricing and exits',
    script:
      "Section four tracks quarter-over-quarter value shifts between Q2 and Q3 2026. The 15.11 billion dollar decline in headline 13F value reflects sharp third-quarter equity repricing across high-beta AI infrastructure names rather than wholesale liquidation, while prior quarters saw clean exits across eight smaller AI application and robotics positions."
  },
  {
    id: 's04',
    num: '05',
    title: 'Rotation Posture & Conviction',
    subtitle: 'Capital conviction tiers across core anchors and tactical positions',
    script:
      "Section five maps Nvidia's rotation posture across the 16 tracked issuers. High-conviction infrastructure anchors—Intel, SpaceX, CoreWeave, Coherent, and Synopsys—retain multi-billion-dollar balance-sheet backing, whereas earlier narrative-driven holdings like Arm, SoundHound AI, and Serve Robotics were monetized into strength."
  },
  {
    id: 's05',
    num: '06',
    title: 'Deal Timeline & Q4 Extrapolated Path',
    subtitle: '2021–2026 milestones plus D3 circular GPU Q4 2026E projection',
    script:
      "Section six pairs Nvidia's 2021 to 2026 Form 13F trajectory with key strategic deal catalysts. The portfolio scaled from just 80 million dollars in 2021 to 63.44 billion in Q2 2026 before settling at 48.33 billion in Q3. The dashed D3 extrapolated overlay projects Q4 2026 exposure rebounding toward 52.6 billion dollars—within a 46.2 to 56.9 billion corridor—driven by circular GPU cluster expansion."
  },
  {
    id: 's06',
    num: '07',
    title: 'Quarterly Capital Stack Evolution',
    subtitle: 'How sector weights shifted from early AI apps to mega-cap infrastructure',
    script:
      "Section seven illustrates how the quarterly mix transformed over time. Early 2023 and 2024 filings were dominated by small-cap biotech, robotics, and voice AI stakes. By 2026, mega-cap compute, semiconductor manufacturing, and hyperscale neocloud equity completely reshaped the stack."
  },
  {
    id: 's07',
    num: '08',
    title: 'Circular GPU Risk Matrix',
    subtitle: 'Customer concentration, GPU-backed debt, and revenue feedback loops',
    script:
      "Section eight evaluates the circular GPU customer risk matrix. When Nvidia holds multi-billion-dollar equity stakes in neocloud customers like CoreWeave and Nebius that simultaneously finance massive GPU cluster orders, revenue growth and balance-sheet equity valuations become tightly coupled—amplifying both upside momentum and downside drawdowns."
  },
  {
    id: 's08',
    num: '09',
    title: '13F Origin & Liquidity Tiers',
    subtitle: 'Strategic private-to-public conversions vs open-market liquidity',
    script:
      "Section nine compares how each stake entered the 13F ledger and its market liquidity tier. Major positions originated from strategic private placements, IPO anchor allocations, or supply partnerships rather than secondary market trading—creating lock-up and signaling constraints if Nvidia ever attempts to trim."
  },
  {
    id: 's09',
    num: '10',
    title: 'Coupling & OLS Regression',
    subtitle: 'Statistical relationship between stake size and GPU customer dependence',
    script:
      "Section ten runs an ordinary least squares regression across Nvidia's holdings, plotting equity stake size against commercial GPU supply coupling. The positive slope confirms that Nvidia's largest capital commitments cluster around partners with the deepest multi-year silicon procurement commitments."
  },
  {
    id: 's10',
    num: '11',
    title: 'Complete 16-Issuer 13F Ledger',
    subtitle: 'Searchable, sortable audit table with CSV export',
    script:
      "Section eleven provides the complete 16-issuer SEC Form 13F ledger—covering all eight active Q3 2026 holdings and all eight exited 2023 to 2025 positions. You can filter by AI stack tier, sort by dollar exposure or circular risk score, and export the full audit dataset to CSV."
  }
];

interface CachedAudio {
  audioBase64: string;
  mimeType: string;
  title: string;
  model: string;
  transcript: Array<{ speaker: string; text: string; sectionId: string }>;
  createdAt: number;
}

const audioCache = new Map<string, CachedAudio>();

function getAiClient(apiVersion?: string): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error(
      'GEMINI_API_KEY is not configured on the server. Add your Gemini API key in Settings > Secrets to generate podcast and narration audio.'
    );
  }
  return new GoogleGenAI({
    apiKey,
    ...(apiVersion ? { apiVersion } : {}),
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function ensurePlayableWav(base64Data: string, returnedMime?: string): { audioBase64: string; mimeType: string } {
  const buf = Buffer.from(base64Data, 'base64');
  // Unary Gemini 3.8 TTS returns a complete RIFF WAV file; pass through directly.
  if (buf.length >= 12 && buf.subarray(0, 4).toString('ascii') === 'RIFF') {
    return { audioBase64: base64Data, mimeType: 'audio/wav' };
  }
  // If raw PCM (audio/l16 / audio/pcm) is ever returned without a RIFF header, wrap as 24kHz 16-bit mono WAV.
  const mimeLower = (returnedMime || '').toLowerCase();
  if (!returnedMime || mimeLower.includes('l16') || mimeLower.includes('pcm')) {
    const rateMatch = mimeLower.match(/rate=(\d+)/);
    const sampleRate = rateMatch ? parseInt(rateMatch[1], 10) : 24000;
    const numChannels = 1;
    const bitsPerSample = 16;
    const byteRate = sampleRate * numChannels * (bitsPerSample / 8);
    const blockAlign = numChannels * (bitsPerSample / 8);
    const header = Buffer.alloc(44);
    header.write('RIFF', 0);
    header.writeUInt32LE(36 + buf.length, 4);
    header.write('WAVE', 8);
    header.write('fmt ', 12);
    header.writeUInt32LE(16, 16);
    header.writeUInt16LE(1, 20);
    header.writeUInt16LE(numChannels, 22);
    header.writeUInt32LE(sampleRate, 24);
    header.writeUInt32LE(byteRate, 28);
    header.writeUInt16LE(blockAlign, 32);
    header.writeUInt16LE(bitsPerSample, 34);
    header.write('data', 36);
    header.writeUInt32LE(buf.length, 40);
    return {
      audioBase64: Buffer.concat([header, buf]).toString('base64'),
      mimeType: 'audio/wav',
    };
  }
  return { audioBase64: base64Data, mimeType: returnedMime };
}

async function withRetry<T>(fn: () => Promise<T>, maxAttempts = 3): Promise<T> {
  let lastErr: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (err: unknown) {
      lastErr = err;
      const msg = err instanceof Error ? err.message : String(err);
      const retryable =
        msg.includes('503') ||
        msg.includes('500') ||
        msg.includes('429') ||
        msg.includes('UNAVAILABLE') ||
        msg.includes('DEADLINE_EXCEEDED');
      if (!retryable || attempt === maxAttempts) {
        throw err;
      }
      await new Promise((r) => setTimeout(r, 700 * Math.pow(2, attempt - 1)));
    }
  }
  throw lastErr;
}

function hashKey(input: string): string {
  return createHash('sha256').update(input).digest('hex').slice(0, 16);
}

function cleanDisplayText(raw: string): string {
  return raw
    .replace(/<breath>/g, '')
    .replace(/<laugh>/g, '')
    .replace(/<gasp>/g, '')
    .replace(/\|([^|]+)\|/g, '($1)')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

async function generateCustomPodcastScript(
  ai: GoogleGenAI,
  customPrompt: string,
  liveContext?: LiveBuybackContext
): Promise<{ title: string; turns: PodcastTurn[] }> {
  const calcNote = liveContext?.trancheLabel
    ? `\nUSER'S LIVE BUYBACK CALCULATOR STATE: Tranche=${liveContext.trancheLabel}, Direct Savings=${liveContext.savedLabel || 'n/a'}, Shares Retired=${liveContext.sharesLabel || 'n/a'}, Discount=${liveContext.discountLabel || 'n/a'}, Remaining Pool=${liveContext.remainingLabel || 'n/a'}. Reference these exact figures if relevant.`
    : '';

  const response = await withRetry(() =>
    ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: `Write a crisp, lively 6-turn financial podcast dialogue between two hosts—Maya (sharp institutional equity & SEC filings anchor) and Devon (witty derivatives & buyback desk analyst)—answering the listener's question using ONLY the verified facts below.

LISTENER FOCUS / QUESTION:
"${customPrompt.slice(0, 400)}"
${calcNote}

VERIFIED DATA BRIEF:
${REPORT_FACTS_BRIEF}

RULES:
- Return JSON with a short episode "title" (max 65 chars) and "turns" (exactly 5 or 6 alternating turns between "Maya" and "Devon").
- Each turn should be 2 to 3 punchy spoken sentences (30–50 words), conversational and sharp—not robotic.
- Sprinkle occasional natural audio cues like <breath>, |yeah|, or |mhm| sparingly (1–2 times across the script).
- Map each turn's "sectionId" to the most relevant report section ("s01", "s01b", "s02", "s05", "s07", or "s10").`,
      config: {
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            title: { type: Type.STRING },
            turns: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  speaker: { type: Type.STRING, enum: ['Maya', 'Devon'] },
                  text: { type: Type.STRING },
                  sectionId: { type: Type.STRING },
                },
                required: ['speaker', 'text', 'sectionId'],
              },
            },
          },
          required: ['title', 'turns'],
        },
      },
    })
  );

  const rawText = (response.text ?? '{}').trim();
  const parsed = JSON.parse(rawText) as { title?: string; turns?: PodcastTurn[] };
  if (!Array.isArray(parsed.turns) || parsed.turns.length < 2) {
    throw new Error('Could not generate a valid podcast dialogue script. Please try rephrasing your prompt.');
  }
  const safeTurns: PodcastTurn[] = parsed.turns.slice(0, 8).map((t, idx) => ({
    speaker: t.speaker === 'Devon' ? 'Devon' : idx % 2 === 1 ? 'Devon' : 'Maya',
    text: String(t.text || '').trim(),
    sectionId: ['s01', 's01b', 's02', 's03', 's04', 's05', 's06', 's07', 's08', 's09', 's10'].includes(t.sectionId)
      ? t.sectionId
      : 's01b',
  }));
  return {
    title: String(parsed.title || 'Custom Nvidia Exposure Deep-Dive').slice(0, 80),
    turns: safeTurns,
  };
}

function buildServerError(err: unknown): { status: number; message: string } {
  let msg = err instanceof Error ? err.message : String(err);
  // Unwrap JSON error payloads returned by the Google API client for cleaner UI messages
  try {
    const parsed = JSON.parse(msg) as { error?: { message?: string } };
    if (parsed?.error?.message) {
      msg = parsed.error.message;
    }
  } catch {
    // keep raw message
  }
  if (msg.includes('API_KEY_INVALID') || msg.includes('PERMISSION_DENIED') || msg.includes('403')) {
    return {
      status: 403,
      message: 'Gemini API authentication failed. Please verify your API key in Settings > Secrets.',
    };
  }
  if (msg.includes('RESOURCE_EXHAUSTED') || msg.includes('429')) {
    return {
      status: 429,
      message: 'Gemini API rate limit reached. Wait a few seconds and retry, or check your quota in Settings > Secrets.',
    };
  }
  if (msg.includes('GEMINI_API_KEY is not configured')) {
    return { status: 500, message: msg };
  }
  return { status: 500, message: msg || 'Audio generation failed.' };
}

/* Builds the Express app with the audio API routes only. Used by the local server below and by the Vercel function in api/index.ts. */
export function createApiApp() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  /* Catalog of curated podcast episodes & 11 section narration chapters */
  app.get('/api/audio/catalog', (_req: Request, res: Response) => {
    res.json({
      hosts: [
        { name: 'Maya', role: 'SEC 13F & Markets Anchor', voice: 'Kore' },
        { name: 'Devon', role: 'Derivatives & Buybacks Analyst', voice: 'Puck' },
      ],
      voices: ['Kore', 'Fenrir', 'Charon', 'Zephyr', 'Puck'],
      episodes: PODCAST_EPISODES.map((ep) => ({
        id: ep.id,
        epNum: ep.epNum,
        sectionId: ep.sectionId,
        title: ep.title,
        subtitle: ep.subtitle,
        durationHint: ep.durationHint,
        sections: ep.sections,
        transcript: ep.turns.map((t) => ({
          speaker: t.speaker,
          text: cleanDisplayText(t.text),
          sectionId: t.sectionId,
        })),
      })),
      chapters: NARRATION_CHAPTERS.map((ch) => ({
        id: ch.id,
        num: ch.num,
        title: ch.title,
        subtitle: ch.subtitle,
      })),
    });
  });

  /* Analysis with Maya & Devon Episode Generator (gemini-3.8-flash-tts + optional gemini-4-hydrogen scripting) */
  app.post('/api/audio/podcast', async (req: Request, res: Response) => {
    try {
      const body = (req.body || {}) as {
        episodeId?: string;
        customPrompt?: string;
        liveContext?: LiveBuybackContext;
      };
      const rawId = typeof body.episodeId === 'string' ? body.episodeId : 'ep-s01';
      const episodeId =
        rawId === 'full-briefing'
          ? 'ep-s01'
          : rawId === 'buyback-resignation'
            ? 'ep-s01b'
            : rawId === 'circular-13f'
              ? 'ep-s07'
              : rawId;
      const customPrompt = typeof body.customPrompt === 'string' ? body.customPrompt.trim() : '';
      const liveContext = body.liveContext;

      const isCustom = episodeId === 'custom' || customPrompt.length > 0;
      const hasCustomBuyback =
        episodeId === 'ep-s01b' &&
        Boolean(liveContext?.trancheLabel && liveContext.trancheLabel !== '$4.72bn' && liveContext.savedLabel);
      const cacheId = isCustom
        ? `analysis:custom:${hashKey(customPrompt + JSON.stringify(liveContext || {}))}`
        : hasCustomBuyback
          ? `analysis:${episodeId}:${hashKey(JSON.stringify(liveContext))}`
          : `analysis:${episodeId}`;

      const cached = audioCache.get(cacheId);
      if (cached) {
        res.json({ ...cached, cached: true });
        return;
      }

      const ai = getAiClient();
      const ttsAi = getAiClient('v1beta');
      let title: string;
      let turns: PodcastTurn[];

      if (isCustom) {
        const promptText =
          customPrompt ||
          'Break down how Nvidia’s post-resignation buyback savings interact with November put/call skew and circular GPU risk.';
        const generated = await generateCustomPodcastScript(ai, promptText, liveContext);
        title = generated.title;
        turns = generated.turns;
      } else {
        const found = PODCAST_EPISODES.find((e) => e.id === episodeId) ?? PODCAST_EPISODES[0];
        title = `Ep. ${found.epNum} — ${found.title}`;
        turns = [...found.turns];
        if (hasCustomBuyback && liveContext) {
          turns.push({
            speaker: 'Devon',
            sectionId: 's01b',
            text: `And looking at your live calculator right now—dialing a ${liveContext.trancheLabel} tranche saves ${liveContext.savedLabel}, retiring ${liveContext.sharesLabel || 'additional shares'} at a ${liveContext.discountLabel || 'steep'} discount per share.`,
          });
        }
      }

      const parts = turns.map((turn) => ({
        text: `${turn.speaker}: ${turn.text}`,
        speechMetadata: {
          speaker: turn.speaker,
          style:
            turn.speaker === 'Maya'
              ? 'Crisp, authoritative institutional financial podcast anchor, engaging and natural'
              : 'Quick-witted, energetic Wall Street derivatives and buybacks co-host, conversational',
        },
      }));

      const ttsResponse = await withRetry(() =>
        ttsAi.models.generateContent({
          model: 'gemini-3.8-flash-tts',
          contents: [{ role: 'user', parts }],
          config: {
            responseModalities: ['AUDIO'],
            speechConfig: {
              multiSpeakerVoiceConfig: {
                speakerVoiceConfigs: [
                  {
                    speaker: 'Maya',
                    voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Kore' } },
                  },
                  {
                    speaker: 'Devon',
                    voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Puck' } },
                  },
                ],
              },
            },
          },
        })
      );

      const inlineData = ttsResponse.candidates?.[0]?.content?.parts?.[0]?.inlineData;
      const rawAudioBase64 = inlineData?.data;

      if (!rawAudioBase64) {
        throw new Error('Gemini TTS did not return audio data. Please try again.');
      }

      const playable = ensurePlayableWav(rawAudioBase64, inlineData?.mimeType);

      const payload: CachedAudio = {
        audioBase64: playable.audioBase64,
        mimeType: playable.mimeType,
        title,
        model: 'gemini-3.8-flash-tts',
        transcript: turns.map((t) => ({
          speaker: t.speaker,
          text: cleanDisplayText(t.text),
          sectionId: t.sectionId,
        })),
        createdAt: Date.now(),
      };

      // Keep cache bounded to 24 entries
      if (audioCache.size >= 24) {
        const oldestKey = audioCache.keys().next().value;
        if (oldestKey) audioCache.delete(oldestKey);
      }
      audioCache.set(cacheId, payload);

      res.json({ ...payload, cached: false });
    } catch (err: unknown) {
      const { status, message } = buildServerError(err);
      res.status(status).json({ error: message });
    }
  });

  /* Single-Speaker Section Narration Generator (gemini-3.8-flash-lite-tts) */
  app.post('/api/audio/narrate', async (req: Request, res: Response) => {
    try {
      const body = (req.body || {}) as {
        sectionId?: string;
        voiceName?: string;
        liveContext?: LiveBuybackContext;
      };
      const sectionId = typeof body.sectionId === 'string' ? body.sectionId : 's01';
      const voiceName =
        typeof body.voiceName === 'string' && VALID_VOICES.has(body.voiceName)
          ? body.voiceName
          : 'Kore';

      const chapter = NARRATION_CHAPTERS.find((c) => c.id === sectionId) ?? NARRATION_CHAPTERS[0];
      let script = chapter.script;

      // Dynamically append user's active Buyback Calculator readout on Spread 02
      if (
        chapter.id === 's01b' &&
        body.liveContext?.trancheLabel &&
        body.liveContext?.savedLabel
      ) {
        script += ` With your current calculator set to a ${body.liveContext.trancheLabel} tranche, Nvidia saves ${body.liveContext.savedLabel}, retiring ${body.liveContext.sharesLabel || 'extra shares'} at a ${body.liveContext.discountLabel || 'steep'} per-share discount, with ${body.liveContext.remainingLabel || 'substantial'} authorization remaining.`;
      }

      const cacheId = `narrate:${chapter.id}:${voiceName}:${hashKey(script)}`;
      const cached = audioCache.get(cacheId);
      if (cached) {
        res.json({ ...cached, cached: true });
        return;
      }

      const ttsAi = getAiClient('v1beta');

      const ttsResponse = await withRetry(() =>
        ttsAi.models.generateContent({
          model: 'gemini-3.8-flash-lite-tts',
          contents: [
            {
              role: 'user',
              parts: [
                {
                  text: script,
                  speechMetadata: {
                    style:
                      'Clear, measured institutional financial briefing narrator, editorial newsroom cadence',
                  },
                },
              ],
            },
          ],
          config: {
            responseModalities: ['AUDIO'],
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: { voiceName },
              },
            },
          },
        })
      );

      const inlineData = ttsResponse.candidates?.[0]?.content?.parts?.[0]?.inlineData;
      const rawAudioBase64 = inlineData?.data;

      if (!rawAudioBase64) {
        throw new Error('Gemini narration TTS did not return audio data. Please try again.');
      }

      const playable = ensurePlayableWav(rawAudioBase64, inlineData?.mimeType);

      const sentences = script
        .split(/(?<=[.!?])\s+/)
        .map((s) => s.trim())
        .filter(Boolean);

      const payload: CachedAudio = {
        audioBase64: playable.audioBase64,
        mimeType: playable.mimeType,
        title: `§${chapter.num} — ${chapter.title}`,
        model: 'gemini-3.8-flash-lite-tts',
        transcript: sentences.map((sentence) => ({
          speaker: `Narrator (${voiceName})`,
          text: sentence,
          sectionId: chapter.id,
        })),
        createdAt: Date.now(),
      };

      if (audioCache.size >= 24) {
        const oldestKey = audioCache.keys().next().value;
        if (oldestKey) audioCache.delete(oldestKey);
      }
      audioCache.set(cacheId, payload);

      res.json({ ...payload, cached: false });
    } catch (err: unknown) {
      const { status, message } = buildServerError(err);
      res.status(status).json({ error: message });
    }
  });

  return app;
}

async function startServer(): Promise<void> {
  const app = createApiApp();

  if (isProd) {
    const distDir = resolve(rootDir, 'dist');
    app.use(express.static(distDir));
    app.use((_req: Request, res: Response) => {
      const idx = resolve(distDir, 'index.html');
      if (existsSync(idx)) {
        res.sendFile(idx);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      root: rootDir,
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
      },
      appType: 'mpa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT} (${isProd ? 'production' : 'development'})`);
  });
}

/* On Vercel the static build is served by the platform and the API runs as a function, so no listener is started. */
if (!process.env.VERCEL) {
  startServer().catch((err) => {
    console.error('Failed to start server:', err);
    process.exit(1);
  });
}
