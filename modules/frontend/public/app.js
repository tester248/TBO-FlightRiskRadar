// FlightRiskRadar Frontend App
const API_BASE_URL = 'http://localhost:5001/api';

// DOM Elements
const searchForm = document.getElementById('search-form');
const loadingEl = document.getElementById('loading');
const resultsEl = document.getElementById('results');
const errorEl = document.getElementById('error');
const statusIndicator = document.getElementById('status-indicator');
const statusText = document.getElementById('status-text');

// Set default date to tomorrow
document.getElementById('date').valueAsDate = new Date(Date.now() + 86400000);

// Check API health on load
checkAPIHealth();

async function checkAPIHealth() {
    try {
        const response = await fetch(`${API_BASE_URL}/health`);
        const data = await response.json();
        
        if (data.status === 'success') {
            statusIndicator.classList.remove('bg-gray-400');
            statusIndicator.classList.add('bg-green-500');
            statusText.textContent = 'API Connected';
            statusText.classList.remove('text-gray-600');
            statusText.classList.add('text-green-600');
        }
    } catch (error) {
        statusIndicator.classList.remove('bg-gray-400');
        statusIndicator.classList.add('bg-red-500');
        statusText.textContent = 'API Offline';
        statusText.classList.remove('text-gray-600');
        statusText.classList.add('text-red-600');
    }
}

// Handle form submission
searchForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    
    const origin = document.getElementById('origin').value.toUpperCase();
    const destination = document.getElementById('destination').value.toUpperCase();
    const date = document.getElementById('date').value;
    
    await searchFlights(origin, destination, date);
});

async function searchFlights(origin, destination, date) {
    // Show loading, hide others
    loadingEl.classList.remove('hidden');
    resultsEl.classList.add('hidden');
    errorEl.classList.add('hidden');
    
    try {
        // Call backend search endpoint
        const response = await fetch(`${API_BASE_URL}/flights/search`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                origin,
                destination,
                date,
                passengers: {
                    adults: 1,
                    children: 0,
                    infants: 0
                }
            })
        });
        
        if (!response.ok) {
            throw new Error(`API returned ${response.status}: ${response.statusText}`);
        }
        
        const data = await response.json();
        displayResults(data, origin, destination);
        
    } catch (error) {
        console.error('Search error:', error);
        showError(error.message || 'Failed to search flights. Please try again.');
    } finally {
        loadingEl.classList.add('hidden');
    }
}

function displayResults(data, origin, destination) {
    const { flights, summary } = data.data || {};
    
    if (!flights || flights.length === 0) {
        showError('No flights found for this route. Try different dates or airports.');
        return;
    }
    
    // Show results
    resultsEl.classList.remove('hidden');
    
    // Update summary
    document.getElementById('results-summary').innerHTML = `
        <div class="flex items-center justify-between">
            <div>
                <p class="text-lg font-semibold">${origin} → ${destination}</p>
                <p class="text-sm text-gray-500">${flights.length} flights found</p>
            </div>
            <div class="text-right">
                <p class="text-sm text-gray-500">Average Risk Score</p>
                <p class="text-2xl font-bold ${getRiskColor(summary?.averageRisk || 50)}">${summary?.averageRisk || 'N/A'}/100</p>
            </div>
        </div>
    `;
    
    // Display flights
    const flightsContainer = document.getElementById('flights-container');
    flightsContainer.innerHTML = flights.map(flight => createFlightCard(flight)).join('');
    
    // Check for high-risk flights
    const hasHighRisk = flights.some(f => f.riskScore >= 70);
    if (hasHighRisk && data.data.hotelRecovery) {
        displayHotelRecovery(data.data.hotelRecovery);
    } else {
        document.getElementById('hotel-recovery').classList.add('hidden');
    }
}

function createFlightCard(flight) {
    const riskLevel = getRiskLevel(flight.riskScore);
    const riskColor = getRiskColor(flight.riskScore);
    
    return `
        <div class="bg-white rounded-lg shadow-md hover:shadow-lg transition-shadow p-6 border-l-4 ${getBorderColor(flight.riskScore)}">
            <div class="flex justify-between items-start mb-4">
                <div>
                    <h4 class="text-xl font-bold text-gray-800">${flight.airline || 'Unknown Airline'}</h4>
                    <p class="text-sm text-gray-600">Flight ${flight.flightNumber || 'N/A'}</p>
                </div>
                <div class="text-right">
                    <div class="inline-block px-3 py-1 rounded-full text-sm font-semibold ${riskLevel.bg} ${riskLevel.text}">
                        ${riskLevel.label}
                    </div>
                    <p class="text-3xl font-bold ${riskColor} mt-1">${flight.riskScore}/100</p>
                </div>
            </div>
            
            <div class="grid grid-cols-2 gap-4 mb-4">
                <div>
                    <p class="text-xs text-gray-500">Departure</p>
                    <p class="text-lg font-semibold">${formatTime(flight.departureTime)}</p>
                </div>
                <div>
                    <p class="text-xs text-gray-500">Arrival</p>
                    <p class="text-lg font-semibold">${formatTime(flight.arrivalTime)}</p>
                </div>
            </div>
            
            <div class="flex justify-between items-center border-t pt-4">
                <div>
                    <p class="text-xs text-gray-500">Duration</p>
                    <p class="font-semibold">${flight.duration || 'N/A'}</p>
                </div>
                <div class="text-right">
                    <p class="text-xs text-gray-500">Price</p>
                    <p class="text-2xl font-bold text-indigo-600">${flight.price || 'N/A'}</p>
                </div>
            </div>
            
            ${flight.riskExplanation ? `
                <div class="mt-4 p-3 bg-gray-50 rounded border border-gray-200">
                    <p class="text-xs font-semibold text-gray-700 mb-1">Risk Analysis:</p>
                    <p class="text-sm text-gray-600">${flight.riskExplanation}</p>
                </div>
            ` : ''}
        </div>
    `;
}

function displayHotelRecovery(hotels) {
    const hotelRecoveryEl = document.getElementById('hotel-recovery');
    const hotelsContainer = document.getElementById('hotels-container');
    
    hotelRecoveryEl.classList.remove('hidden');
    hotelsContainer.innerHTML = hotels.map(hotel => `
        <div class="bg-white rounded-lg shadow-md p-5 border border-gray-200">
            <div class="flex justify-between items-start mb-3">
                <div>
                    <h4 class="text-lg font-bold text-gray-800">🏨 ${hotel.name}</h4>
                    <p class="text-sm text-gray-600">📍 ${hotel.distance || 'Near airport'}</p>
                </div>
                <div class="text-right">
                    <p class="text-xs text-gray-500">From</p>
                    <p class="text-xl font-bold text-green-600">${hotel.price}</p>
                </div>
            </div>
            
            <div class="flex items-center space-x-4 text-sm text-gray-600 mb-3">
                <span>⭐ ${hotel.rating || '4.0'}/5</span>
                <span>• ${hotel.amenities || 'WiFi, Breakfast'}</span>
            </div>
            
            <button class="w-full bg-green-600 hover:bg-green-700 text-white font-semibold py-2 px-4 rounded transition">
                Book Safety Net
            </button>
        </div>
    `).join('');
}

function showError(message) {
    errorEl.classList.remove('hidden');
    document.getElementById('error-message').textContent = message;
    resultsEl.classList.add('hidden');
}

function getRiskLevel(score) {
    if (score < 30) return { label: 'Low Risk', bg: 'bg-green-100', text: 'text-green-800' };
    if (score < 70) return { label: 'Medium Risk', bg: 'bg-yellow-100', text: 'text-yellow-800' };
    return { label: 'High Risk', bg: 'bg-red-100', text: 'text-red-800' };
}

function getRiskColor(score) {
    if (score < 30) return 'text-risk-low';
    if (score < 70) return 'text-risk-medium';
    return 'text-risk-high';
}

function getBorderColor(score) {
    if (score < 30) return 'border-green-500';
    if (score < 70) return 'border-yellow-500';
    return 'border-red-500';
}

function formatTime(time) {
    if (!time) return 'N/A';
    try {
        return new Date(time).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
    } catch {
        return time;
    }
}
