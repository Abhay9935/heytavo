import type { ProductFeature, ProductPlan } from '../types/projectRequirements';

// Only propose checks for capabilities in the brief. Keep examples outside the
// confirmed requirements, especially where a business decision is still open.
export function featureChecks(plan: ProductPlan, feature: ProductFeature, exception?: string) {
  const { requirements: r } = plan;
  const context = [r.idea, r.primaryGoal, exception, ...r.userRoles.flatMap(u => u.permissions)].join(' ');
  const name = feature.name;
  const subject = r.mustHaveFeatures.length === 1 ? name + ' ' + context : name;
  if (/reserv|book|appointment|choose.*time/i.test(subject)) {
    if (/equipment|lab gear|camera/i.test(context)) return [
      'Choose equipment EQ-07 for 10–11 AM and submit a request. Check the equipment, time and status after reopening it.',
      ...(/approv|staff decide/i.test(context) ? [
        'As the requester, try to approve your own request. Only authorized staff should be able to change the decision.',
        'Have staff approve overlapping requests for EQ-07 at the same time. Only one approval should persist. A different unit should still be available.',
      ] : ['Try an end time before the start. No reservation should be saved. Correct the time and retry once.']),
    ];
    if (/salon|appointment|reserve a time/i.test(context)) return [
      'Choose an available service and time. Check that the saved appointment shows the selected time and the agreed confirmation status.',
      'Submit the last available time from two sessions. Check the agreed capacity and offer another time if the slot fills up.',
    ];
  }
  if (/album|portfolio|published work|case stud/i.test(subject) && /draft|unpublish|published|private/i.test(context + name)) return [
    'Open a published link in a guest window. Verify the intended work is visible.',
    'Open a draft link directly as a guest. Verify that neither the content nor a cached preview appears.',
  ];
  if (/order|checkout|purchase/i.test(subject) && /store|stock|inventory|shop|cart/i.test(context)) return [
    'Order one available item. Compare the confirmation against the product, quantity and total you chose.',
    'With one unit left, submit two orders together. Only one should succeed. Check that stock stops at zero and the other buyer can revise the order.',
  ];
  if (/quote|proposal/i.test(subject) && /approv|accept/i.test(subject)) return [
    'Approve the current quote once and reopen it. Check the stored amount, version and decision.',
    'Send a revised quote and try the previous link. Verify the agreed version policy and make sure the old link cannot approve the new amount.',
  ];
  if (/expense|claim|receipt/i.test(subject) && /receipt/i.test(context)) return [
    'Submit a sample expense with a receipt and check the amount and attachment on the saved report.',
    'Remove the receipt and submit again. Check the receipt policy. If required, block submission and keep the entered amount for correction.',
  ];
  const page = plan.pages.find(p => p.purpose.toLowerCase().includes(name.toLowerCase()));
  const start = page ? 'Open ' + page.route + ' and try “' + (page.buttons[0]?.label || name) + '”.'
    : 'Try “' + name + '” as ' + (r.targetUsers[0] || 'an intended user') + '.';
  return [
    start + ' Record the first visible change and compare it with the expected result.',
    exception ? 'Recreate this exception with sample data and check the recovery behavior — ' + exception
      : 'Interrupt “' + name + '” halfway through. Resume once and check that the result matches a single successful attempt.',
  ];
}
