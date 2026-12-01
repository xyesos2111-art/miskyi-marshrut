'use strict';

const ticketPrice = 12;
const simulationDuration = 45 * 60 * 1000;
const maxQuantity = 9;
const storageKey = 'miskyi-marshrut:ticket:v1:' + location.pathname.replace(/index\.html$/, '');
const transportNames = new Map([['bus', 'Автобус'], ['trolley', 'Тролейбус']]);
const dateFormat = new Intl.DateTimeFormat('uk-UA', {
  day: 'numeric', month: 'long', timeZone: 'Europe/Kyiv',
});
const timeFormat = new Intl.DateTimeFormat('uk-UA', {
  hour: 'numeric', minute: '2-digit', hour12: false, timeZone: 'Europe/Kyiv',
});
const priceFormat = new Intl.NumberFormat('uk-UA', { style: 'currency', currency: 'UAH' });
const referenceFormat = new Intl.NumberFormat('uk-UA');

const byId = (id) => document.getElementById(id);
const paymentScreen = byId('payment-screen');
const ticketScreen = byId('ticket-screen');
const detailsScreen = byId('details-screen');
const form = byId('payment-form');
const vehicle = byId('vehicle');
const vehicleError = byId('vehicle-error');
const lastTicketButton = byId('last-ticket');
const decrease = byId('decrease');
const increase = byId('increase');
const quantityOutput = byId('quantity');
const total = byId('total');
const timer = byId('timer');
const timerLabel = byId('timer-label');
const countdown = byId('countdown');
const expired = byId('expired');
const ticketPhoto = byId('ticket-photo');
const vehiclePattern = /^[0-9]{1,6}$/;

let quantity = 1;
let ticket = readTicket();
let timerId;

function readTicket() {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    if (
      saved && transportNames.has(saved.transport) &&
      typeof saved.vehicle === 'string' && vehiclePattern.test(saved.vehicle) &&
      Number.isInteger(saved.quantity) && saved.quantity >= 1 && saved.quantity <= maxQuantity &&
      Number.isSafeInteger(saved.createdAt) && saved.createdAt > 0 &&
      saved.createdAt <= 8.64e15 - simulationDuration &&
      saved.endsAt === saved.createdAt + simulationDuration
    ) {
      return saved;
    }
  } catch {
    // The form stays usable when web storage is unavailable.
  }
  return null;
}

function renderTotals() {
  quantityOutput.value = String(quantity);
  total.value = priceFormat.format(quantity * ticketPrice);
  decrease.disabled = quantity === 1;
  increase.disabled = quantity === maxQuantity;
}

function clearVehicleError() {
  vehicle.removeAttribute('aria-invalid');
  vehicleError.hidden = true;
}

function updateTimer() {
  const seconds = Math.max(0, Math.ceil((ticket.endsAt - Date.now()) / 1000));
  const finished = seconds === 0;
  const minutesText = String(Math.floor(seconds / 60)).padStart(2, '0');
  const secondsText = String(seconds % 60).padStart(2, '0');
  countdown.textContent = minutesText + ':' + secondsText;
  timer.classList.toggle('finished', finished);
  timerLabel.textContent = finished ? 'Час вичерпано' : 'Відлік часу';
  expired.hidden = !finished;
  if (finished) window.clearInterval(timerId);
  return !finished;
}

function showTicket(moveFocus = true) {
  if (!ticket) return;
  const unit = ticket.quantity === 1 ? 'квиток' : ticket.quantity <= 4 ? 'квитки' : 'квитків';
  byId('ticket-date').textContent = 'Створено ' + dateFormat.format(ticket.createdAt) + ' о ' + timeFormat.format(ticket.createdAt);
  byId('ticket-quantity').textContent = ticket.quantity + ' ' + unit;
  byId('ticket-type').textContent = transportNames.get(ticket.transport);
  byId('ticket-vehicle').textContent = '№ ' + ticket.vehicle;
  byId('ticket-reference').textContent = referenceFormat.format(100000 + ticket.createdAt % 900000);
  paymentScreen.hidden = true;
  detailsScreen.hidden = true;
  ticketScreen.hidden = false;
  window.clearInterval(timerId);
  if (updateTimer()) timerId = window.setInterval(updateTimer, 250);
  if (moveFocus) byId('ticket-title').focus({ preventScroll: true });
  window.scrollTo(0, 0);
}

function showPayment(moveFocus = true) {
  window.clearInterval(timerId);
  ticketScreen.hidden = true;
  detailsScreen.hidden = true;
  paymentScreen.hidden = false;
  lastTicketButton.hidden = !ticket;
  if (moveFocus) byId('payment-title').focus({ preventScroll: true });
  window.scrollTo(0, 0);
}

function showDetails(moveFocus) {
  window.clearInterval(timerId);
  byId('details-kind').textContent = ticket.quantity === 1 ? 'Повний' : 'Повний × ' + ticket.quantity;
  byId('details-price').textContent = priceFormat.format(ticket.quantity * ticketPrice);
  ticketScreen.hidden = true;
  paymentScreen.hidden = true;
  detailsScreen.hidden = false;
  if (moveFocus) byId('details-title').focus({ preventScroll: true });
  window.scrollTo(0, 0);
}

function renderScreen(moveFocus = true) {
  if (location.hash === '#details' && ticket) {
    showDetails(moveFocus);
  } else if (location.hash === '#ticket' && ticket) {
    showTicket(moveFocus);
  } else {
    showPayment(moveFocus);
  }
}

function navigate(hash) {
  if (location.hash === hash) {
    renderScreen();
  } else {
    location.hash = hash;
  }
}

decrease.addEventListener('click', () => {
  quantity -= 1;
  renderTotals();
});
increase.addEventListener('click', () => {
  quantity += 1;
  renderTotals();
});
vehicle.addEventListener('input', clearVehicleError);
vehicle.addEventListener('invalid', (event) => {
  event.preventDefault();
  vehicle.setAttribute('aria-invalid', 'true');
  vehicleError.hidden = false;
  vehicle.focus();
});

form.addEventListener('submit', (event) => {
  event.preventDefault();
  const createdAt = Date.now();
  ticket = {
    transport: new FormData(form).get('transport'),
    vehicle: vehicle.value,
    quantity,
    createdAt,
    endsAt: createdAt + simulationDuration,
  };
  try {
    localStorage.setItem(storageKey, JSON.stringify(ticket));
  } catch {
    // The ticket can still be used during this visit.
  }
  navigate('#ticket');
});

lastTicketButton.addEventListener('click', () => navigate('#ticket'));
window.addEventListener('hashchange', () => renderScreen());
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && !ticketScreen.hidden) updateTimer();
});
window.addEventListener('pageshow', (event) => {
  if (event.persisted) {
    ticket = readTicket() ?? ticket;
    renderScreen(false);
  }
});

renderTotals();
renderScreen(false);

ticketPhoto.addEventListener('load', () => { ticketPhoto.hidden = false; });
if (ticketPhoto.naturalWidth > 0) ticketPhoto.hidden = false;
