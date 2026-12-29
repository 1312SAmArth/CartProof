// Fictional fixtures. Amounts are whole rupees, inclusive of tax.
const coupon = (code, off, min = 0) => ({code, off, min});
const bank = (card, percent, cap, min = 0) => ({card, percent, cap, min});
const listing = (id, store, price, days, terms = {}) =>
  ({id, store, price, days, fee: 0, ...terms});

export const catalog = [
  {
    product: 'Sonic Arc Pro', variant: 'Graphite', kind: 'audio',
    aliases: ['headphones', 'arc pro', 'headset', 'sonic'],
    offers: [
      listing('A1','EchoMart', 7990, 2, {coupon: coupon('BEAT20',1600), checkout:{reject:true}}),
      listing('A2','PixelCart', 8299, 1, {coupon: coupon('SOUND500',500), bank:bank('HDFC',10,900,7500), stack:true, fee:30}),
      listing('A3','AudioBay', 7499, 3, {fee:99, cashback:800, bank:bank('ICICI',10,600)}),
      listing('A4','Volt Store', 7690, 2, {coupon:coupon('NEW400',400), bank:bank('SBI',12,900),stack:false}),
      listing('A5','Urban HiFi', 6999, 4, {fee:199, checkout:{price:7399}})
    ]
  },
  {
    product:'Nova 12', variant:'128 GB', kind:'phone', aliases:['phone','nova 12','smartphone'],
    offers:[
      listing('B1','PixelCart',23999,2,{bank:bank('SBI',10,1500),coupon:coupon('NOVA',800)}),
      listing('B2','Volt Store',22999,1,{fee:49,cashback:1500}),
      listing('B3','EchoMart',22500,3,{checkout:{stock:false}}),
      listing('B4','MobileHub',24999,2,{coupon:coupon('FEST',1000),bank:bank('HDFC',10,2500,23000),stack:true})
    ]
  },
  {
    product:'Nova 12', variant:'256 GB', kind:'phone', aliases:['phone','nova 12','smartphone'],
    offers:[
      listing('C1','MobileHub',26000,1,{bank:bank('ICICI',10,2000)}),
      listing('C2','PixelCart',25500,2,{coupon:coupon('EXTRA',1000),checkout:{price:26999}}),
      listing('C3','Volt Store',26500,3,{bank:bank('SBI',10,1500),fee:100,cashback:2000})
    ]
  },
  {
    product:'Stride One', variant:'UK 9', kind:'shoe', aliases:['shoes','sneakers','stride'],
    offers:[
      listing('D1','Trackside',3499,2,{coupon:coupon('RUN',500,3500),fee:100}),
      listing('D2','Step Lab',3699,1,{coupon:coupon('SPRINT',300),bank:bank('HDFC',10,500,3500),stack:true}),
      listing('D3','Urban Lane',2999,4,{fee:400}),
      listing('D4','PixelCart',3299,2,{checkout:{stock:false}})
    ]
  },
  {
    product:'Orbit Mini', variant:'Slate', kind:'other', aliases:['speaker'],
    offers:[
      listing('E3','EchoMart',1500,2),
      listing('E2','PixelCart',1500,1),
      listing('E1','Volt Store',1500,1)
    ]
  }
];
export const demos = [
  'Sonic Arc Pro under ₹8,000 with HDFC within 4 days',
  'Nova 12 128 GB under ₹23k with SBI',
  'Nova 12 256 GB within 2 days with ICICI',
  'Stride One UK 9 shoes under ₹3,500',
  'Orbit Mini Slate up to ₹1,500 by tomorrow',
  'Nova 12 under ₹25,000',
];

export const banks = ['HDFC','ICICI','SBI','AXIS','NONE'];
export const normalize = s => s.toLowerCase().replace(/(\d)\s+gb\b/g,'$1gb')
  .replace(/\buk\s*(\d+)/g,'uk $1').replace(/[^\p{L}\p{N}+.]+/gu,' ').trim();
export const sku = p => normalize(p.product+' '+p.variant);

export function validateCatalog(input) {
  const ids = new Set(), names = new Set();
  function check(ok, key) { if (!ok) throw Error('Invalid catalog field or duplicate value — ' + key); }
  function str(v) { return typeof v === 'string' && v.trim() === v && v.length > 0 && v.length <= 80; }
  function amount(v) { return Number.isSafeInteger(v) && v >= 0 && v <= 10000000; }
  function fields(o, allowed) {
    check(o && typeof o === 'object' && !Array.isArray(o) &&
      Object.keys(o).every(k => allowed.split(' ').includes(k)), allowed);
  }
  check(Array.isArray(input) && input.length && input.length <= 40, 'products');
  for (const p of input) {
    fields(p,'product variant kind aliases offers');
    check(str(p.product) && str(p.variant), 'product / variant');
    check(normalize(p.product) && normalize(p.variant),'empty identity');
    const name = sku(p);
    check(!names.has(name), name);
    names.add(name);
    check(p.kind === undefined || ['audio','phone','shoe','other'].includes(p.kind),'kind');
    check(p.aliases === undefined || (Array.isArray(p.aliases) && p.aliases.length<=10 && p.aliases.every(a=>str(a)&&normalize(a))), 'aliases');
    check(Array.isArray(p.offers) && p.offers.length && p.offers.length<=20,'offers');
    for (const o of p.offers) {
      fields(o,'id store price days fee cashback coupon bank stack checkout allowMarkdown');
      check(str(o.id) && /^[a-zA-Z0-9-]{1,20}$/.test(o.id) && !ids.has(o.id), 'id');
      ids.add(o.id);
      check(str(o.store) && amount(o.price) && o.price>0 && amount(o.days) && o.days<=90,'store / price / days');
      for(const key of ['fee','cashback']) check(o[key]===undefined || amount(o[key]),key);
      check(o.stack===undefined || typeof o.stack==='boolean','stack');
      if(o.coupon!==undefined) {
        fields(o.coupon,'code off min');
        check(str(o.coupon.code) && amount(o.coupon.off) && amount(o.coupon.min),'coupon');
      }
      if(o.bank!==undefined) {
        fields(o.bank,'card percent cap min');
        check(banks.slice(0,-1).includes(o.bank.card) && amount(o.bank.percent) && o.bank.percent<=100 &&
          amount(o.bank.cap) && amount(o.bank.min),'bank');
      }
      check(o.allowMarkdown===undefined || typeof o.allowMarkdown==='boolean','allowMarkdown');
      if(o.checkout!==undefined) {
        fields(o.checkout,'reject stock price');
        check(!o.checkout.reject || o.coupon,'rejection requires coupon');
        check(o.allowMarkdown || !(o.checkout.price<o.price),'allowMarkdown must be true for price drops');
        for(const k of ['reject','stock']) check(o.checkout[k]===undefined || typeof o.checkout[k]==='boolean',k);
        check(o.checkout.price===undefined || (amount(o.checkout.price) && o.checkout.price>0),'checkout.price');
      }
    }
  }
  return input;
}
