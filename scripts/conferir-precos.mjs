// Precos da PEFUMES (so le): quantos valores diferentes existem.
const j = await (await fetch('https://script.google.com/macros/s/AKfycbwbLE6xVmi_JHqb_HMYpisXcCViAUtUbzJYmDrbbT8R4qWTImVhHqoTTYNkTAnekV1C/exec', { redirect: 'follow' })).json();
const l = Array.isArray(j) ? j : Object.values(j).find(Array.isArray); console.log('LINHAS', l.length, JSON.stringify(Object.keys(l[0])));
const ks = Array.isArray(l[0]) ? l[0].map((_, i) => i).filter((i) => /pre|vis|60|100/i.test(String(l[0][i]))) : Object.keys(l[0]).filter((k) => /pre|vis|60|100/i.test(k));
for (const k of ks) { const c = {}; for (const x of l) c[x[k]] = (c[x[k]] || 0) + 1; console.log('PRECO', k, JSON.stringify(c).slice(0, 400)); }
