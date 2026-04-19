export function buildInsights() {
  return [
    {
      id: 'helium-crisis', title: 'Helium Supply Crisis', category: 'Critical Resource', priority: 'critical',
      summary: 'Qatar shutdown + Strait of Hormuz closure = 30% of global supply offline. Essential for chips, MRI machines, rockets.',
      details: [
        { label: 'Supply offline', value: '~30% globally' },
        { label: 'Remaining inventory', value: '~6 months' },
        { label: 'Primary use', value: 'Semiconductors, MRI, Space' },
        { label: 'Qatar offline since', value: 'March 2026' },
      ],
      tickers: [
        { symbol: 'LIN', name: 'Linde plc', price: 491.52, changePct: -0.8, marketCap: '$228B', pe: '33.6x', yearReturn: '+8.2%' },
        { symbol: 'APD', name: 'Air Products', price: 278.40, changePct: -0.4, marketCap: '$62B', pe: '22.1x', yearReturn: '+5.1%' },
      ],
    },
    {
      id: 'uranium-squeeze', title: 'Uranium Supply Squeeze', category: 'Energy Transition', priority: 'high',
      summary: 'Nuclear renaissance meets structural underinvestment in mining. Governments + Big Tech building reactors, old contracts expiring.',
      details: [
        { label: 'Capacity goal (2050)', value: '400 GW (4x current)' },
        { label: 'Enrichment increase needed', value: '12x domestic' },
        { label: 'Mine ramp-up time', value: '5+ years' },
        { label: 'Russian ban effective', value: '2028' },
      ],
      tickers: [
        { symbol: 'CCJ', name: 'Cameco Corp', price: 104.17, changePct: -0.48, marketCap: '$45B', pe: '106x', yearReturn: '+22%' },
        { symbol: 'URA', name: 'Global X Uranium ETF', price: 29.84, changePct: -0.6, marketCap: '$3.1B', pe: 'N/A', yearReturn: '+18%' },
      ],
    },
    {
      id: 'rare-earth', title: 'Rare Earth Supply Bottleneck', category: 'Critical Materials', priority: 'high',
      summary: 'China restricts 7+ rare earth elements. Western supply chains scrambling for alternatives.',
      details: [
        { label: '2025 export decline', value: '-15.8% vs avg' },
        { label: 'Demand growth by 2050', value: '7-10x current' },
        { label: 'Alternative supply ETA', value: '2027+' },
        { label: 'Elements restricted', value: '7+ (April 2025)' },
      ],
      tickers: [
        { symbol: 'MP',   name: 'MP Materials', price: 51.84, changePct: 0.28, marketCap: '$9.2B', pe: 'N/A', yearReturn: '+34%' },
        { symbol: 'REMX', name: 'VanEck Rare Earth ETF', price: 58.20, changePct: 0.1, marketCap: '$0.8B', pe: 'N/A', yearReturn: '+19%' },
      ],
    },
    {
      id: 'copper-deficit', title: 'Structural Copper Deficit', category: 'Industrial Metals', priority: 'moderate',
      summary: 'EV transition requires 3-4x more copper than ICE. New mine lead times 7-10 years, ore grades declining.',
      details: [
        { label: 'EV copper intensity', value: '3-4x conventional' },
        { label: 'New mine lead time', value: '7-10 years' },
        { label: 'Price forecast', value: '$12,000+/ton' },
        { label: 'Ore grade decline', value: 'Accelerating globally' },
      ],
      tickers: [
        { symbol: 'COPX', name: 'Global X Copper Miners ETF', price: 71.33, changePct: 0.62, marketCap: '$3.2B', pe: 'N/A', yearReturn: '+28%' },
        { symbol: 'FCX',  name: 'Freeport-McMoRan', price: 44.81, changePct: 0.5, marketCap: '$64B', pe: '19.2x', yearReturn: '+12%' },
      ],
    },
  ];
}
