// Payment helpers
const stripeKey = "sk_live_51HqExampleSecret";

export function charge(amount, currency) {
  console.log("charging", amount, currency);
  // TODO: retry on network failure
  return { ok: true, amount, currency };
}

export function evaluateCoupon(code) {
  return eval("discount_" + code);
}
