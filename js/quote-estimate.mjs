// Both editors use public unit prices. Only checkout can authorize a final amount.
export function quoteEstimate(products,zone,tariffs){
 const rules=globalThis.PTHCheckoutForm;
 const lines=products.map(({precio_venta,price,...p})=>p);
 const pickup=lines.some(rules.requiresPickup);
 const free=lines.length>0&&lines.every(rules.freeDelivery);
 const estimate=rules.estimate({lines,...zone,tariffs,pickup:pickup||free});
 return {...estimate,pickup,free};
}
