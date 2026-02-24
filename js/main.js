const API_BASE_HOLIDAYS = 'https://date.nager.at/api/v3/PublicHolidays';
const API_BASE_COUNTRIES = 'https://restcountries.com/v3.1';
const API_BASE_WEATHER = 'https://api.open-meteo.com/v1';
const API_BASE_EVENTS = 'https://app.ticketmaster.com/discovery/v2/events.json';
const API_KEY_EVENTS = 'VwECw2OiAzxVzIqnwmKJUG41FbeXJk1y';
const API_BASE_CURRENCY = 'https://api.exchangerate-api.com/v4/latest';
const API_BASE_SUNRISE = 'https://api.sunrise-sunset.org/json';
const API_BASE_RECIPE = 'https://www.themealdb.com/api/json/v1/1';

let currentCountry = 'EG';
let currentCountryName = 'Egypt';
let currentCity = 'Cairo';
let currentYear = 2026;
let currentLat = 30.0444;
let currentLng = 31.2357;
let currentCurrency = 'USD';
let allCountries = [];
let savedPlans = [];
let currentFilter = 'all';
let weatherData = null;
let eventsData = [];
let currencyRates = null;
let sunTimes = null;
let recipesData = [];

function showLoading(text) {
  const overlay = document.getElementById('loading-overlay');
  const loadingText = document.getElementById('loading-text');
  if (overlay) {
    overlay.classList.remove('hidden');
    if (loadingText) loadingText.textContent = text || 'Loading...';
  }
}

function hideLoading() {
  const overlay = document.getElementById('loading-overlay');
  if (overlay) overlay.classList.add('hidden');
}

function showToast(message, type) {
  const container = document.getElementById('toast-container');
  if (!container) return;

  const toast = document.createElement('div');
  toast.className = 'toast toast-' + type;

  let icon = 'fa-check-circle';
  if (type === 'error') icon = 'fa-exclamation-circle';
  if (type === 'warning') icon = 'fa-exclamation-triangle';
  if (type === 'info') icon = 'fa-info-circle';

  toast.innerHTML = '<i class="fa-solid ' + icon + '"></i><span>' + message + '</span>';
  container.appendChild(toast);

  setTimeout(() => toast.classList.add('show'), 10);
  setTimeout(() => {
    toast.classList.remove('show');
    setTimeout(() => {
      if (toast.parentNode) container.removeChild(toast);
    }, 300);
  }, 3000);
}

function formatNumber(num) {
  const str = num.toString();
  let result = '';
  let count = 0;

  let i = str.length - 1;
  while (i >= 0) {
    result = str.charAt(i) + result;
    count++;
    if (count % 3 === 0 && i !== 0) {
      result = ',' + result;
    }
    i--;
  }
  return result;
}

function getDayName(dateStr) {
  const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const parts = dateStr.split('-');
  const date = new Date(parts[0], parts[1] - 1, parts[2]);
  return days[date.getDay()];
}

function getMonthName(monthNum) {
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return months[monthNum - 1];
}

function loadSavedPlans() {
  savedPlans = [];
  updatePlansCount();
}

function savePlansToStorage() {
  updatePlansCount();
}

function addPlan(plan) {
  let exists = false;
  let i = 0;
  while (i < savedPlans.length) {
    if (savedPlans[i].id === plan.id && savedPlans[i].type === plan.type) {
      exists = true;
      break;
    }
    i++;
  }

  if (!exists) {
    savedPlans.push(plan);
    savePlansToStorage();
    showToast('Added to My Plans!', 'success');
    return true;
  } else {
    showToast('Already in your plans', 'info');
    return false;
  }
}

function removePlan(id, type) {
  const newPlans = [];
  let i = 0;
  while (i < savedPlans.length) {
    if (!(savedPlans[i].id === id && savedPlans[i].type === type)) {
      newPlans.push(savedPlans[i]);
    }
    i++;
  }
  savedPlans = newPlans;
  savePlansToStorage();
  renderMyPlans();
  showToast('Removed from plans', 'info');
}

function clearAllPlans() {
  if (savedPlans.length === 0) {
    showToast('No plans to clear', 'info');
    return;
  }

  if (confirm('Are you sure you want to clear all saved plans?')) {
    savedPlans = [];
    savePlansToStorage();
    renderMyPlans();
    showToast('All plans cleared', 'success');
  }
}
function isPlanSaved(id, type) {
  let i = 0;
  while (i < savedPlans.length) {
    if (savedPlans[i].id === id && savedPlans[i].type === type) {
      return true;
    }
    i++;
  }
  return false;
}

function updatePlansCount() {
  const badge = document.getElementById('plans-count');
  const statSaved = document.getElementById('stat-saved');

  if (badge) {
    badge.textContent = savedPlans.length;
    if (savedPlans.length > 0) {
      badge.classList.remove('hidden');
    } else {
      badge.classList.add('hidden');
    }
  }

  if (statSaved) statSaved.textContent = savedPlans.length;
  updateFilterCounts();
}

function updateFilterCounts() {
  let allCount = savedPlans.length;
  let holidayCount = 0;
  let eventCount = 0;
  let lwCount = 0;

  let i = 0;
  while (i < savedPlans.length) {
    if (savedPlans[i].type === 'holiday') holidayCount++;
    if (savedPlans[i].type === 'event') eventCount++;
    if (savedPlans[i].type === 'longweekend') lwCount++;
    i++;
  }

  const filterAll = document.getElementById('filter-all-count');
  const filterHoliday = document.getElementById('filter-holiday-count');
  const filterEvent = document.getElementById('filter-event-count');
  const filterLW = document.getElementById('filter-lw-count');

  if (filterAll) filterAll.textContent = allCount;
  if (filterHoliday) filterHoliday.textContent = holidayCount;
  if (filterEvent) filterEvent.textContent = eventCount;
  if (filterLW) filterLW.textContent = lwCount;
}


async function fetchCountries() {
  showLoading('Loading countries...');

  try {
    const response = await fetch('https://date.nager.at/api/v3/AvailableCountries');
    if (!response.ok) throw new Error('Failed to fetch countries');

    const data = await response.json();
    allCountries = data;
    populateCountryDropdown();

    const statCountries = document.getElementById('stat-countries');
    if (statCountries) statCountries.textContent = allCountries.length + '+';
  } catch (error) {
    console.error('Error fetching countries:', error);
    showToast('Failed to load countries', 'error');
  } finally {
    hideLoading();
  }
}

async function fetchHolidays(country, year) {
  showLoading('Loading holidays...');

  try {
    const response = await fetch(API_BASE_HOLIDAYS + '/' + year + '/' + country);
    if (!response.ok) throw new Error('Failed to fetch holidays');

    const data = await response.json();
    renderHolidays(data);

    const statHolidays = document.getElementById('stat-holidays');
    if (statHolidays) statHolidays.textContent = data.length;
  } catch (error) {
    console.error('Error fetching holidays:', error);
    showToast('Failed to load holidays', 'error');
  } finally {
    hideLoading();
  }
}

async function fetchCountryInfo(countryCode) {
  showLoading('Loading country info...');

  try {
    const response = await fetch(API_BASE_COUNTRIES + '/alpha/' + countryCode);
    if (!response.ok) throw new Error('Failed to fetch country info');

    const data = await response.json();
    const country = data[0];
    renderCountryInfo(country);

    if (country.capital && country.capital.length > 0) {
  currentCity = country.capital[0];
  updateCityDropdown(currentCity);
}


    if (country.latlng && country.latlng.length >= 2) {
      currentLat = country.latlng[0];
      currentLng = country.latlng[1];
      await fetchWeather(currentLat, currentLng);
      await fetchSunTimes(currentLat, currentLng);
    }

    if (country.currencies) {
      const keys = Object.keys(country.currencies);
      if (keys.length > 0) {
        currentCurrency = keys[0];
        await fetchCurrencyRates(currentCurrency);
      }
    }
  } catch (error) {
    console.error('Error fetching country info:', error);
    showToast('Failed to load country info', 'error');
  } finally {
    hideLoading();
  }
}

async function fetchWeather(lat, lng) {
  try {
    const url = API_BASE_WEATHER + '/forecast?latitude=' + lat + '&longitude=' + lng +
      '&current=temperature_2m,relative_humidity_2m,weather_code,wind_speed_10m' +
      '&daily=temperature_2m_max,temperature_2m_min,weather_code&timezone=auto';
    const response = await fetch(url);

    if (!response.ok) throw new Error('Failed to fetch weather');

    weatherData = await response.json();
    renderWeather(weatherData);
  } catch (error) {
    console.error('Error fetching weather:', error);
  }
}

async function fetchEvents(city, countryCode) {
  try {
    const url = API_BASE_EVENTS + '?apikey=' + API_KEY_EVENTS +
      '&keyword=' + encodeURIComponent(city) +
      '&countryCode=' + countryCode + '&size=10';
    const response = await fetch(url);

    if (!response.ok) throw new Error('Failed to fetch events');

    const data = await response.json();
    if (data && data._embedded && data._embedded.events) {
      eventsData = data._embedded.events;
      renderEvents(eventsData);

      const statEvents = document.getElementById('stat-events');
      if (statEvents) statEvents.textContent = eventsData.length;
    }
  } catch (error) {
    console.error('Error fetching events:', error);
    showToast('Failed to load events', 'error');
  }
}

async function fetchCurrencyRates(baseCurrency) {
  try {
    const response = await fetch(API_BASE_CURRENCY + '/' + baseCurrency);
    if (!response.ok) throw new Error('Failed to fetch currency rates');

    const data = await response.json();
    if (data && data.rates) {
      currencyRates = data;
      renderCurrency(data);
    }
  } catch (error) {
    console.error('Error fetching currency rates:', error);
  }
}

async function fetchSunTimes(lat, lng) {
  try {
    const now = new Date();
    const dateStr = now.getFullYear() + '-' +
      (now.getMonth() + 1).toString().padStart(2, '0') + '-' +
      now.getDate().toString().padStart(2, '0');

    const url = API_BASE_SUNRISE + '?lat=' + lat + '&lng=' + lng + '&date=' + dateStr + '&formatted=0';
    const response = await fetch(url);

    if (!response.ok) throw new Error('Failed to fetch sun times');

    const data = await response.json();
    if (data && data.results) {
      sunTimes = data.results;
      renderSunTimes(sunTimes);
    }
  } catch (error) {
    console.error('Error fetching sun times:', error);
  }
}

async function fetchRecipes(limit) {
  try {
    const response = await fetch(API_BASE_RECIPE + '/search.php?s=');
    if (!response.ok) throw new Error('Failed to fetch recipes');

    const data = await response.json();
    if (data && data.meals) {
      recipesData = data.meals;
      renderRecipes(recipesData);
    }
  } catch (error) {
    console.error('Error fetching recipes:', error);
    showToast('Failed to load recipes', 'error');
  }
}
function populateCountryDropdown() {
  const select = document.getElementById('global-country');
  if (!select) return;

  select.innerHTML = '<option value="">Select Country</option>';

  let i = 0;
  while (i < allCountries.length) {
    const country = allCountries[i];
    const option = document.createElement('option');
    option.value = country.countryCode;
    option.textContent = country.name;

    if (country.countryCode === currentCountry) {
      option.selected = true;
    }

    select.appendChild(option);
    i++;
  }
}

function renderCountryInfo(country) {
  const container = document.getElementById('dashboard-country-info');
  if (!container) return;

  const capital = country.capital ? country.capital[0] : 'N/A';
  const population = country.population ? formatNumber(country.population) : 'N/A';
  const area = country.area ? formatNumber(country.area) + ' km²' : 'N/A';
  const region = country.region || 'N/A';
  const subregion = country.subregion || '';

  let callingCode = 'N/A';
  if (country.idd && country.idd.root) {
    callingCode = country.idd.root;
    if (country.idd.suffixes && country.idd.suffixes.length > 0) {
      callingCode += country.idd.suffixes[0];
    }
  }

  const drivingSide = country.car && country.car.side ?
    country.car.side.charAt(0).toUpperCase() + country.car.side.slice(1) : 'N/A';

  const currencies = [];
  if (country.currencies) {
    const keys = Object.keys(country.currencies);
    let i = 0;
    while (i < keys.length) {
      const cur = country.currencies[keys[i]];
      currencies.push(cur.name + ' (' + cur.symbol + ')');
      i++;
    }
  }

  const languages = [];
  if (country.languages) {
    const keys = Object.keys(country.languages);
    let i = 0;
    while (i < keys.length) {
      languages.push(country.languages[keys[i]]);
      i++;
    }
  }

  const borders = country.borders || [];

  let html = '<div class="dashboard-country-header">';
  html += '<img src="https://flagcdn.com/w160/' + currentCountry.toLowerCase() + '.png" alt="' + country.name.common + '" class="dashboard-country-flag">';
  html += '<div class="dashboard-country-title">';
  html += '<h3>' + country.name.common + '</h3>';
  html += '<p class="official-name">' + country.name.official + '</p>';
  html += '<span class="region"><i class="fa-solid fa-location-dot"></i> ' + region;
  if (subregion) html += ' • ' + subregion;
  html += '</span></div></div>';

  html += '<div class="dashboard-country-grid">';
  html += '<div class="dashboard-country-detail"><i class="fa-solid fa-building-columns"></i><span class="label">Capital</span><span class="value">' + capital + '</span></div>';
  html += '<div class="dashboard-country-detail"><i class="fa-solid fa-users"></i><span class="label">Population</span><span class="value">' + population + '</span></div>';
  html += '<div class="dashboard-country-detail"><i class="fa-solid fa-ruler-combined"></i><span class="label">Area</span><span class="value">' + area + '</span></div>';
  html += '<div class="dashboard-country-detail"><i class="fa-solid fa-globe"></i><span class="label">Continent</span><span class="value">' + region + '</span></div>';
  html += '<div class="dashboard-country-detail"><i class="fa-solid fa-phone"></i><span class="label">Calling Code</span><span class="value">' + callingCode + '</span></div>';
  html += '<div class="dashboard-country-detail"><i class="fa-solid fa-car"></i><span class="label">Driving Side</span><span class="value">' + drivingSide + '</span></div>';
  html += '</div>';

  html += '<div class="dashboard-country-extras">';

  if (currencies.length > 0) {
    html += '<div class="dashboard-country-extra"><h4><i class="fa-solid fa-coins"></i> Currency</h4><div class="extra-tags">';
    let i = 0;
    while (i < currencies.length) {
      html += '<span class="extra-tag">' + currencies[i] + '</span>';
      i++;
    }
    html += '</div></div>';
  }

  if (languages.length > 0) {
    html += '<div class="dashboard-country-extra"><h4><i class="fa-solid fa-language"></i> Languages</h4><div class="extra-tags">';
    let i = 0;
    while (i < languages.length) {
      html += '<span class="extra-tag">' + languages[i] + '</span>';
      i++;
    }
    html += '</div></div>';
  }

  if (borders.length > 0) {
    html += '<div class="dashboard-country-extra"><h4><i class="fa-solid fa-map-location-dot"></i> Neighbors</h4><div class="extra-tags">';
    let i = 0;
    while (i < borders.length) {
      html += '<span class="extra-tag border-tag">' + borders[i] + '</span>';
      i++;
    }
    html += '</div></div>';
  }

  html += '</div>';
  html += '<div class="dashboard-country-actions">';
  html += '<a href="https://www.google.com/maps/place/' + country.name.common + '" target="_blank" class="btn-map-link">';
  html += '<i class="fa-solid fa-map"></i> View on Google Maps</a>';
  html += '</div>';

  container.innerHTML = html;
}

function renderWeather(data) {
  const container = document.getElementById('weather-content');
  if (!container || !data.current) return;

  const temp = Math.round(data.current.temperature_2m);
  const humidity = data.current.relative_humidity_2m;
  const windSpeed = Math.round(data.current.wind_speed_10m);
  const weatherCode = data.current.weather_code;

  let weatherDesc = 'Clear';
  let weatherIcon = 'fa-sun';

  if (weatherCode >= 61 && weatherCode <= 67) {
    weatherDesc = 'Rainy';
    weatherIcon = 'fa-cloud-rain';
  } else if (weatherCode >= 71 && weatherCode <= 77) {
    weatherDesc = 'Snowy';
    weatherIcon = 'fa-snowflake';
  } else if (weatherCode >= 80 && weatherCode <= 82) {
    weatherDesc = 'Showers';
    weatherIcon = 'fa-cloud-showers-heavy';
  } else if (weatherCode >= 2 && weatherCode <= 3) {
    weatherDesc = 'Cloudy';
    weatherIcon = 'fa-cloud';
  }

  const daily = data.daily || { temperature_2m_max: [temp], temperature_2m_min: [temp] };
  const maxTemp = Math.round(daily.temperature_2m_max[0]);
  const minTemp = Math.round(daily.temperature_2m_min[0]);

  let forecastHTML = '';
  let i = 0;
  while (i < 7 && i < daily.temperature_2m_max.length) {
    const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const date = new Date();
    date.setDate(date.getDate() + i);
    const dayName = dayNames[date.getDay()];

    forecastHTML += '<div class="forecast-day ' + (i === 0 ? 'today' : '') + '">';
    forecastHTML += '<div class="forecast-day-name">';
    forecastHTML += '<span class="day-label">' + dayName + '</span>';
    forecastHTML += '<span class="day-date">' + date.getDate() + ' ' + getMonthName(date.getMonth() + 1) + '</span>';
    forecastHTML += '</div>';
    forecastHTML += '<div class="forecast-icon"><i class="fa-solid ' + weatherIcon + '"></i></div>';
    forecastHTML += '<div class="forecast-temps">';
    forecastHTML += '<span class="temp-max">' + Math.round(daily.temperature_2m_max[i]) + '°</span>';
    forecastHTML += '<span class="temp-min">' + Math.round(daily.temperature_2m_min[i]) + '°</span>';
    forecastHTML += '</div>';
    forecastHTML += '</div>';
    i++;
  }

  const now = new Date();
  const dayName = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][now.getDay()];
  const monthName = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'][now.getMonth()];
  const dateStr = dayName + ', ' + monthName + ' ' + now.getDate() + ', ' + now.getFullYear();

  container.innerHTML = '<div class="weather-hero-card weather-sunny">' +
    '<div class="weather-location">' +
    '<i class="fa-solid fa-location-dot"></i>' +
    '<span>' + currentCity + '</span>' +
    '<span class="weather-time">' + dateStr + '</span>' +
    '</div>' +
    '<div class="weather-hero-main">' +
    '<div class="weather-hero-left">' +
    '<div class="weather-hero-icon"><i class="fa-solid ' + weatherIcon + '"></i></div>' +
    '<div class="weather-hero-temp">' +
    '<span class="temp-value">' + temp + '</span>' +
    '<span class="temp-unit">°C</span>' +
    '</div>' +
    '</div>' +
    '<div class="weather-hero-right">' +
    '<div class="weather-condition">' + weatherDesc + '</div>' +
    '<div class="weather-feels">Feels like ' + temp + '°C</div>' +
    '<div class="weather-high-low">' +
    '<span class="high"><i class="fa-solid fa-arrow-up"></i> ' + maxTemp + '°</span>' +
    '<span class="low"><i class="fa-solid fa-arrow-down"></i> ' + minTemp + '°</span>' +
    '</div>' +
    '</div>' +
    '</div>' +
    '</div>' +
    '<div class="weather-details-grid">' +
    '<div class="weather-detail-card">' +
    '<div class="detail-icon humidity"><i class="fa-solid fa-droplet"></i></div>' +
    '<div class="detail-info">' +
    '<span class="detail-label">Humidity</span>' +
    '<span class="detail-value">' + humidity + '%</span>' +
    '</div>' +
    '</div>' +
    '<div class="weather-detail-card">' +
    '<div class="detail-icon wind"><i class="fa-solid fa-wind"></i></div>' +
    '<div class="detail-info">' +
    '<span class="detail-label">Wind</span>' +
    '<span class="detail-value">' + windSpeed + ' km/h</span>' +
    '</div>' +
    '</div>' +
    '<div class="weather-detail-card">' +
    '<div class="detail-icon uv"><i class="fa-solid fa-sun"></i></div>' +
    '<div class="detail-info">' +
    '<span class="detail-label">UV Index</span>' +
    '<span class="detail-value">6</span>' +
    '</div>' +
    '</div>' +
    '<div class="weather-detail-card">' +
    '<div class="detail-icon precip"><i class="fa-solid fa-cloud-rain"></i></div>' +
    '<div class="detail-info">' +
    '<span class="detail-label">Precipitation</span>' +
    '<span class="detail-value">0%</span>' +
    '</div>' +
    '</div>' +
    '</div>' +
    '<div class="weather-section">' +
    '<h3 class="weather-section-title"><i class="fa-solid fa-calendar-week"></i> 7-Day Forecast</h3>' +
    '<div class="forecast-list">' + forecastHTML + '</div>' +
    '</div>';
}

function renderEvents(events) {
  const container = document.getElementById('events-content');
  if (!container) return;

  container.innerHTML = '';

  let i = 0;
  while (i < events.length && i < 10) {
    const event = events[i];
    const card = document.createElement('div');
    card.className = 'event-card';

    let eventDate = 'TBA';
    let eventTime = '';

    if (event.dates && event.dates.start) {
      if (event.dates.start.localDate) {
        const parts = event.dates.start.localDate.split('-');
        eventDate = parts[2] + ' ' + getMonthName(parseInt(parts[1])) + ' ' + parts[0];
      }
      if (event.dates.start.localTime) {
        eventTime = event.dates.start.localTime;
      }
    }

    const venue = event._embedded && event._embedded.venues && event._embedded.venues[0] ?
      event._embedded.venues[0].name : 'Venue TBA';

    const imageUrl = event.images && event.images[0] ? event.images[0].url :
      'https://images.unsplash.com/photo-1493225457124-a3eb161ffa5f?w=400&h=200&fit=crop';

    const isSaved = isPlanSaved(event.id, 'event');
    const heartClass = isSaved ? 'fa-solid' : 'fa-regular';

    card.innerHTML = '<div class="event-card-image">' +
      '<img src="' + imageUrl + '" alt="' + event.name + '">' +
      '<span class="event-card-category">Event</span>' +
      '<button class="event-card-save event-save-btn" data-id="' + event.id + '" data-name="' + event.name + '" data-date="' + eventDate + '" data-location="' + venue + '">' +
      '<i class="' + heartClass + ' fa-heart"></i></button>' +
      '</div>' +
      '<div class="event-card-body">' +
      '<h3>' + event.name + '</h3>' +
      '<div class="event-card-info">' +
      '<div><i class="fa-regular fa-calendar"></i>' + eventDate + (eventTime ? ' at ' + eventTime : '') + '</div>' +
      '<div><i class="fa-solid fa-location-dot"></i>' + venue + '</div>' +
      '</div>' +
      '<div class="event-card-footer">' +
      '<button class="btn-event event-save-btn" data-id="' + event.id + '" data-name="' + event.name + '" data-date="' + eventDate + '" data-location="' + venue + '">' +
      '<i class="' + heartClass + ' fa-heart"></i> Save</button>' +
      '<a href="' + (event.url || '#') + '" target="_blank" class="btn-buy-ticket">' +
      '<i class="fa-solid fa-ticket"></i> Buy Tickets</a>' +
      '</div>' +
      '</div>';

    container.appendChild(card);
    i++;
  }

  attachEventSaveListeners();
}

function renderCurrency(data) {
  const container = document.getElementById('currency-result');
  if (!container || !data.rates) return;

  const fromSelect = document.getElementById('currency-from');
  const toSelect = document.getElementById('currency-to');
  const amountInput = document.getElementById('currency-amount');

  const fromCurrency = fromSelect.value;
  const toCurrency = toSelect.value;
  const amount = parseFloat(amountInput.value) || 100;

  const rate = data.rates[toCurrency] / data.rates[fromCurrency];
  const convertedAmount = (amount * rate).toFixed(2);

  const now = new Date();
  const dateStr = now.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });

  container.innerHTML = '<div class="conversion-display">' +
    '<div class="conversion-from">' +
    '<span class="amount">' + amount.toFixed(2) + '</span>' +
    '<span class="currency-code">' + fromCurrency + '</span>' +
    '</div>' +
    '<div class="conversion-equals"><i class="fa-solid fa-equals"></i></div>' +
    '<div class="conversion-to">' +
    '<span class="amount">' + convertedAmount + '</span>' +
    '<span class="currency-code">' + toCurrency + '</span>' +
    '</div>' +
    '</div>' +
    '<div class="exchange-rate-info">' +
    '<p>1 ' + fromCurrency + ' = ' + rate.toFixed(4) + ' ' + toCurrency + '</p>' +
    '<small>Last updated: ' + dateStr + '</small>' +
    '</div>';
}

function renderSunTimes(times) {
  const container = document.getElementById('sun-times-content');
  if (!container) return;

  function formatTime(isoTime) {
    const date = new Date(isoTime);
    let hours = date.getHours();
    const minutes = date.getMinutes();
    const ampm = hours >= 12 ? 'PM' : 'AM';
    hours = hours % 12;
    hours = hours ? hours : 12;
    const minutesStr = minutes < 10 ? '0' + minutes : minutes;
    return hours + ':' + minutesStr + ' ' + ampm;
  }

  const sunrise = formatTime(times.sunrise);
  const sunset = formatTime(times.sunset);
  const solarNoon = formatTime(times.solar_noon);

  const dayLengthParts = times.day_length.split(':');
  const dayLength = dayLengthParts[0] + 'h ' + dayLengthParts[1] + 'm';

  const now = new Date();
  const dayName = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][now.getDay()];
  const dateStr = now.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });

  container.innerHTML = '<div class="sun-main-card">' +
    '<div class="sun-main-header">' +
    '<div class="sun-location">' +
    '<h2><i class="fa-solid fa-location-dot"></i> ' + currentCity + '</h2>' +
    '<p>Sun times for your selected location</p>' +
    '</div>' +
    '<div class="sun-date-display">' +
    '<div class="date">' + dateStr + '</div>' +
    '<div class="day">' + dayName + '</div>' +
    '</div>' +
    '</div>' +
    '<div class="sun-times-grid">' +
    '<div class="sun-time-card sunrise">' +
    '<div class="icon"><i class="fa-solid fa-sun"></i></div>' +
    '<div class="label">Sunrise</div>' +
    '<div class="time">' + sunrise + '</div>' +
    '<div class="sub-label">Golden Hour Start</div>' +
    '</div>' +
    '<div class="sun-time-card noon">' +
    '<div class="icon"><i class="fa-solid fa-sun"></i></div>' +
    '<div class="label">Solar Noon</div>' +
    '<div class="time">' + solarNoon + '</div>' +
    '<div class="sub-label">Sun at Highest</div>' +
    '</div>' +
    '<div class="sun-time-card sunset">' +
    '<div class="icon"><i class="fa-solid fa-sun"></i></div>' +
    '<div class="label">Sunset</div>' +
    '<div class="time">' + sunset + '</div>' +
    '<div class="sub-label">Golden Hour End</div>' +
    '</div>' +
    '<div class="sun-time-card daylight">' +
    '<div class="icon"><i class="fa-solid fa-hourglass-half"></i></div>' +
    '<div class="label">Day Length</div>' +
    '<div class="time">' + dayLength + '</div>' +
    '<div class="sub-label">Total Daylight</div>' +
    '</div>' +
    '</div>' +
    '</div>';
}

function renderRecipes(recipes) {
  const container = document.getElementById('recipes-content');
  if (!container) return;

  container.innerHTML = '<div class="empty-state">' +
    '<div class="empty-icon"><i class="fa-solid fa-heart-crack"></i></div>' +
    '<h3>Recipe Feature Coming Soon</h3>' +
    '<p>The recipe API is currently being updated. Check back soon!</p>' +
    '</div>';
}

function renderHolidays(holidays) {
  const container = document.getElementById('holidays-content');
  if (!container) return;

  container.innerHTML = '';

  let i = 0;
  while (i < holidays.length) {
    const holiday = holidays[i];
    const parts = holiday.date.split('-');
    const day = parseInt(parts[2]);
    const month = getMonthName(parseInt(parts[1]));
    const dayName = getDayName(holiday.date);

    const isSaved = isPlanSaved(holiday.date, 'holiday');
    const heartClass = isSaved ? 'fa-solid' : 'fa-regular';

    const card = document.createElement('div');
    card.className = 'holiday-card';
    card.innerHTML = '<div class="holiday-card-header">' +
      '<div class="holiday-date-box"><span class="day">' + day + '</span><span class="month">' + month + '</span></div>' +
      '<button class="holiday-action-btn save-holiday-btn" data-id="' + holiday.date + '" data-name="' + holiday.name + '" data-date="' + holiday.date + '" data-day="' + dayName + '">' +
      '<i class="' + heartClass + ' fa-heart"></i></button>' +
      '</div>' +
      '<h3>' + holiday.name + '</h3>' +
      '<p class="holiday-name">' + (holiday.localName || holiday.name) + '</p>' +
      '<div class="holiday-card-footer">' +
      '<span class="holiday-day-badge"><i class="fa-regular fa-calendar"></i> ' + dayName + '</span>' +
      '<span class="holiday-type-badge">Public</span>' +
      '</div>';

    container.appendChild(card);
    i++;
  }

  attachHolidaySaveListeners();
}

function renderMyPlans() {
  const container = document.getElementById('plans-content');
  if (!container) return;

  const filteredPlans = [];
  let i = 0;

  if (currentFilter === 'all') {
    while (i < savedPlans.length) {
      filteredPlans.push(savedPlans[i]);
      i++;
    }
  } else {
    while (i < savedPlans.length) {
      if (savedPlans[i].type === currentFilter) {
        filteredPlans.push(savedPlans[i]);
      }
      i++;
    }
  }

  if (filteredPlans.length === 0) {
    container.innerHTML = '<div class="empty-state">' +
      '<div class="empty-icon"><i class="fa-solid fa-heart-crack"></i></div>' +
      '<h3>No Saved Plans Yet</h3>' +
      '<p>Start exploring and save holidays, events, or long weekends you like!</p>' +
      '<button class="btn-primary" id="start-exploring-btn">' +
      '<i class="fa-solid fa-compass"></i> Start Exploring</button>' +
      '</div>';

    const exploreBtn = document.getElementById('start-exploring-btn');
    if (exploreBtn) {
      exploreBtn.onclick = function () {
        switchView('dashboard');
      };
    }
    return;
  }

  container.innerHTML = '';

  i = 0;
  while (i < filteredPlans.length) {
    const plan = filteredPlans[i];
    const card = document.createElement('div');
    card.className = 'plan-card';

    let html = '';

    if (plan.type === 'holiday') {
      const parts = plan.date.split('-');
      const formattedDate = parts[2] + ' ' + getMonthName(parseInt(parts[1])) + ' ' + parts[0];

      html = '<div class="plan-card-header">' +
        '<span class="plan-type-badge holiday"><i class="fa-solid fa-calendar-check"></i> Holiday</span>' +
        '<button class="plan-remove-btn" data-id="' + plan.id + '" data-type="' + plan.type + '">' +
        '<i class="fa-solid fa-trash"></i></button>' +
        '</div>' +
        '<h3>' + plan.name + '</h3>' +
        '<div class="plan-details">' +
        '<div class="plan-detail"><i class="fa-regular fa-calendar"></i> ' + formattedDate + '</div>' +
        '<div class="plan-detail"><i class="fa-solid fa-clock"></i> ' + plan.day + '</div>' +
        '</div>';
    } else if (plan.type === 'event') {
      html = '<div class="plan-card-header">' +
        '<span class="plan-type-badge event"><i class="fa-solid fa-ticket"></i> Event</span>' +
        '<button class="plan-remove-btn" data-id="' + plan.id + '" data-type="' + plan.type + '">' +
        '<i class="fa-solid fa-trash"></i></button>' +
        '</div>' +
        '<h3>' + plan.name + '</h3>' +
        '<div class="plan-details">' +
        '<div class="plan-detail"><i class="fa-regular fa-calendar"></i> ' + plan.date + '</div>' +
        '<div class="plan-detail"><i class="fa-solid fa-location-dot"></i> ' + plan.location + '</div>' +
        '</div>';
    }

    card.innerHTML = html;
    container.appendChild(card);
    i++;
  }

  attachPlanRemoveListeners();
}
function attachHolidaySaveListeners() {
  const buttons = document.getElementsByClassName('save-holiday-btn');
  let i = 0;
  while (i < buttons.length) {
    buttons[i].onclick = function () {
      const plan = {
        id: this.getAttribute('data-id'),
        type: 'holiday',
        name: this.getAttribute('data-name'),
        date: this.getAttribute('data-date'),
        day: this.getAttribute('data-day')
      };

      if (addPlan(plan)) {
        this.querySelector('i').className = 'fa-solid fa-heart';
      }
    };
    i++;
  }
}

function attachEventSaveListeners() {
  const buttons = document.getElementsByClassName('event-save-btn');
  let i = 0;
  while (i < buttons.length) {
    buttons[i].onclick = function () {
      const plan = {
        id: this.getAttribute('data-id'),
        type: 'event',
        name: this.getAttribute('data-name'),
        date: this.getAttribute('data-date'),
        location: this.getAttribute('data-location')
      };

      if (addPlan(plan)) {
        this.querySelector('i').className = 'fa-solid fa-heart';
      }
    };
    i++;
  }
}

function attachPlanRemoveListeners() {
  const buttons = document.getElementsByClassName('plan-remove-btn');
  let i = 0;
  while (i < buttons.length) {
    buttons[i].onclick = function () {
      removePlan(this.getAttribute('data-id'), this.getAttribute('data-type'));
    };
    i++;
  }
}

function attachFilterListeners() {
  const filters = document.getElementsByClassName('plan-filter');
  let i = 0;
  while (i < filters.length) {
    filters[i].onclick = function () {
      let j = 0;
      while (j < filters.length) {
        filters[j].classList.remove('active');
        j++;
      }
      this.classList.add('active');
      currentFilter = this.getAttribute('data-filter');
      renderMyPlans();
    };
    i++;
  }
}

function switchView(viewName) {
  const views = document.getElementsByClassName('view');
  let i = 0;
  while (i < views.length) {
    views[i].classList.remove('active');
    i++;
  }

  const navItems = document.getElementsByClassName('nav-item');
  i = 0;
  while (i < navItems.length) {
    navItems[i].classList.remove('active');
    i++;
  }

  const targetView = document.getElementById(viewName + '-view');
  if (targetView) targetView.classList.add('active');

  const targetNav = document.querySelector('[data-view="' + viewName + '"]');
  if (targetNav) targetNav.classList.add('active');

  const pageTitle = document.getElementById('page-title');
  const pageSubtitle = document.getElementById('page-subtitle');

  const titles = {
    dashboard: ['Dashboard', 'Welcome back! Ready to plan your next adventure?'],
    holidays: ['Public Holidays', 'Explore holidays in ' + currentCountryName + ' for ' + currentYear],
    events: ['Local Events', 'Discover events happening in ' + currentCity],
    weather: ['Weather', 'Check weather in ' + currentCity],
    currency: ['Currency Converter', 'Convert between currencies'],
    'sun-times': ['Sun Times', 'Sunrise and sunset times for ' + currentCity],
    'my-plans': ['My Plans', 'Your saved travel plans']
  };

  if (titles[viewName]) {
    if (pageTitle) pageTitle.textContent = titles[viewName][0];
    if (pageSubtitle) pageSubtitle.textContent = titles[viewName][1];
  }

  if (viewName === 'my-plans') renderMyPlans();

  const sidebar = document.getElementById('sidebar');
  const overlay = document.getElementById('sidebar-overlay');
  if (sidebar) sidebar.classList.remove('active');
  if (overlay) overlay.classList.add('hidden');
}

function updateDateTime() {
  const now = new Date();
  const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  let hours = now.getHours();
  const minutes = now.getMinutes();
  const ampm = hours >= 12 ? 'PM' : 'AM';
  hours = hours % 12;
  hours = hours ? hours : 12;
  const minutesStr = minutes < 10 ? '0' + minutes : minutes;

  const timeStr = days[now.getDay()] + ', ' + months[now.getMonth()] + ' ' + now.getDate() + ', ' + hours + ':' + minutesStr + ' ' + ampm;

  const dateTimeEl = document.getElementById('current-datetime');
  if (dateTimeEl) dateTimeEl.textContent = timeStr;
}

(async function () {
  loadSavedPlans();
  await fetchCountries();
  await fetchHolidays(currentCountry, currentYear);
  await fetchCountryInfo(currentCountry);
  await fetchEvents(currentCity, currentCountry);
  await fetchRecipes(12);

  const navItems = document.getElementsByClassName('nav-item');
  let i = 0;
  while (i < navItems.length) {
    navItems[i].onclick = function (e) {
      e.preventDefault();
      switchView(this.getAttribute('data-view'));
    };
    i++;
  }
  const searchBtn = document.getElementById('global-search-btn');
  if (searchBtn) {
    searchBtn.onclick = async function () {
      const countrySelect = document.getElementById('global-country');
      const citySelect = document.getElementById('global-city');
      const yearSelect = document.getElementById('global-year');

      if (countrySelect && countrySelect.value) {
        currentCountry = countrySelect.value;
        currentCountryName = countrySelect.options[countrySelect.selectedIndex].textContent;
      }
      if (citySelect) currentCity = citySelect.value;
      if (yearSelect) currentYear = parseInt(yearSelect.value);

      if (!currentCountry) {
        showToast('Please select a country', 'warning');
        return;
      }

      await fetchHolidays(currentCountry, currentYear);
      await fetchCountryInfo(currentCountry);
      await fetchEvents(currentCity, currentCountry);

      const selectedFlag = document.getElementById('selected-country-flag');
      const selectedCountryNameEl = document.getElementById('selected-country-name');
      const selectedCityNameEl = document.getElementById('selected-city-name');

      if (selectedFlag) selectedFlag.src = 'https://flagcdn.com/w80/' + currentCountry.toLowerCase() + '.png';
      if (selectedCountryNameEl) selectedCountryNameEl.textContent = currentCountryName;
      if (selectedCityNameEl) selectedCityNameEl.textContent = '• ' + currentCity;
    };
  }

  const convertBtn = document.getElementById('convert-btn');
  const swapBtn = document.getElementById('swap-currencies-btn');

  async function convertCurrency() {
    const fromSelect = document.getElementById('currency-from');
    if (fromSelect) {
      const baseCurrency = fromSelect.value;
      await fetchCurrencyRates(baseCurrency);
    }
  }

  if (convertBtn) {
    convertBtn.onclick = convertCurrency;
  }

  if (swapBtn) {
    swapBtn.onclick = async function () {
      const fromSelect = document.getElementById('currency-from');
      const toSelect = document.getElementById('currency-to');
      if (fromSelect && toSelect) {
        const temp = fromSelect.value;
        fromSelect.value = toSelect.value;
        toSelect.value = temp;
        await convertCurrency();
      }
    };
  }
  const clearAllBtn = document.getElementById('clear-all-plans-btn');
  if (clearAllBtn) clearAllBtn.onclick = clearAllPlans;
  attachFilterListeners();
  const mobileMenuBtn = document.getElementById('mobile-menu-btn');
  const sidebar = document.getElementById('sidebar');
  const overlay = document.getElementById('sidebar-overlay');

  if (mobileMenuBtn && sidebar && overlay) {
    mobileMenuBtn.onclick = function () {
      sidebar.classList.add('active');
      overlay.classList.remove('hidden');
    };
    overlay.onclick = function () {
      sidebar.classList.remove('active');
      overlay.classList.add('hidden');
    };
  }
  updateDateTime();
  setInterval(updateDateTime, 1000);
})();





function updateCityDropdown(cityName) {
  const citySelect = document.getElementById('global-city');
  if (!citySelect) return;

  citySelect.innerHTML = '';

  const option = document.createElement('option');
  option.value = cityName;
  option.textContent = cityName;

  citySelect.appendChild(option);
}


const countrySelect = document.getElementById('global-country');

countrySelect.addEventListener('change', async () => {
  const countryCode = countrySelect.value;

  if (!countryCode) return;

  currentCountry = countryCode;
  currentCountryName = countrySelect.options[countrySelect.selectedIndex].textContent;

  await fetchCountryInfo(countryCode);

  await fetchEvents(currentCity, currentCountry);
});




