const recipes = [
  [16, 'Medium-fine grind. Bloom for 30 seconds, then pour slowly over 3 minutes.'],
  [15, 'Coarse grind. Steep for 4 minutes before gently pressing the plunger.'],
  [8, 'Extra-coarse grind. Steep in the fridge for 12 hours, then strain and dilute to taste.']
];
const amount = document.getElementById('amount');
const methods = document.querySelectorAll('.methods button');
let current = 0;
function calculate() {
  const [ratio, guide] = recipes[current];
  document.getElementById('volume').textContent = amount.value + ' ml';
  document.getElementById('ratio').textContent = '1 : ' + ratio;
  document.getElementById('grams').textContent = (Number(amount.value) / ratio).toFixed(1);
  document.getElementById('guide').textContent = guide;
  amount.setAttribute('aria-valuetext', amount.value + ' millilitres');
}
methods.forEach((button, index) => button.addEventListener('click', () => {
  current = index;
  methods.forEach(item => item.setAttribute('aria-pressed', String(item === button)));
  calculate();
}));
amount.addEventListener('input', calculate);
calculate();
