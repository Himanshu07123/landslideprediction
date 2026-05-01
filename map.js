/**
 * Map JavaScript - Map page functionality
 * Handles interactive Leaflet map with risk markers and popups
 */

// Map instance
let map = null;
let markersLayer = null;
let userLocationMarker = null;
let locationWatchId = null;
let isTrackingLocation = false;

// Map configuration
const mapConfig = {
    center: [27.7172, 85.3240], // Kathmandu, Nepal (default)
    zoom: 10,
    tileLayer: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
    attribution: '&copy; OpenStreetMap contributors'
};

// Risk colors for markers
const riskColors = {
    safe: '#34a853',
    moderate: '#fbbc04',
    high: '#ea4335'
};

// Initialize map
function initMap() {
    const mapContainer = document.getElementById('map');
    if (!mapContainer) return;
    
    // Create map instance
    map = L.map('map').setView(mapConfig.center, mapConfig.zoom);
    
    // Add tile layer
    L.tileLayer(mapConfig.tileLayer, {
        attribution: mapConfig.attribution,
        maxZoom: 19
    }).addTo(map);
    
    // Create markers layer
    markersLayer = L.layerGroup().addTo(map);
    
    // Load initial markers
    loadMapMarkers();
    
    // Add map controls
    addMapControls();
}

// Add map controls
function addMapControls() {
    if (!map) return;
    
    // Custom zoom control
    L.control.zoom({
        position: 'topright'
    }).addTo(map);
    
    // Add scale control
    L.control.scale({
        position: 'bottomleft',
        imperial: true,
        metric: true
    }).addTo(map);
}

// Load map markers from API
async function loadMapMarkers() {
    try {
        const response = await fetch('/api/sensor-data');
        const data = await response.json();
        
        if (data.ok) {
            updateMarkers(data.sensors);
            fitBounds(data.sensors);
        }
    } catch (error) {
        console.error('Error loading markers:', error);
        showToast('Failed to load map markers', 'error');
    }
}

// Update markers on map
function updateMarkers(sensors) {
    if (!markersLayer) return;
    
    // Clear existing markers
    markersLayer.clearLayers();
    
    if (!sensors || sensors.length === 0) return;
    
    // Add new markers
    sensors.forEach(sensor => {
        const marker = createMarker(sensor);
        if (marker) {
            markersLayer.addLayer(marker);
        }
    });
    
    // Update legend
    updateLegend(sensors);
}

// Create marker for sensor
function createMarker(sensor) {
    // Use sensor coordinates if available, otherwise use default
    const lat = sensor.latitude || 27.7172 + (Math.random() - 0.5) * 0.1;
    const lng = sensor.longitude || 85.3240 + (Math.random() - 0.5) * 0.1;
    
    const riskClass = sensor.risk_level.toLowerCase();
    const color = riskColors[riskClass] || riskColors.safe;
    
    // Create custom icon
    const icon = L.divIcon({
        className: 'custom-marker',
        html: `
            <div class="marker-pin" style="background-color: ${color};">
                <i class="fas fa-exclamation-triangle"></i>
            </div>
        `,
        iconSize: [30, 42],
        iconAnchor: [15, 42],
        popupAnchor: [0, -35]
    });
    
    // Create marker
    const marker = L.marker([lat, lng], { icon });
    
    // Create popup content with predict button
    const popupContent = `
        <div class="marker-popup">
            <h4>${sensor.name}</h4>
            <div class="popup-risk">
                <span class="risk-badge ${riskClass}">${sensor.risk_level}</span>
            </div>
            <div class="popup-data">
                <p><strong>Rainfall:</strong> ${sensor.rainfall} mm</p>
                <p><strong>Soil Moisture:</strong> ${sensor.soil_moisture}%</p>
                <p><strong>Probability:</strong> ${sensor.probability}%</p>
            </div>
            <div class="popup-time">
                <i class="fas fa-clock"></i> ${sensor.timestamp}
            </div>
            <button class="btn btn-sm btn-primary" style="margin-top: 10px; width: 100%;" 
                onclick="goToPredict('${sensor.name}')">
                <i class="fas fa-calculator"></i> Predict
            </button>
        </div>
    `;
    
    marker.bindPopup(popupContent, {
        maxWidth: 250,
        className: 'custom-popup'
    });
    
    return marker;
}

// Navigate to predict page with location data
function goToPredict(locationName) {
    // Store location in sessionStorage for predict page to use
    sessionStorage.setItem('selectedLocation', locationName);
    window.location.href = '/predict';
}

// Load selected location from sessionStorage on page load
function loadSelectedLocation() {
    const selectedLocation = sessionStorage.getItem('selectedLocation');
    if (selectedLocation) {
        sessionStorage.removeItem('selectedLocation');
        
        const locationSelect = document.getElementById('locationSelect');
        if (locationSelect) {
            locationSelect.value = selectedLocation;
            // Trigger the location select handler
            if (typeof handleLocationSelect === 'function') {
                handleLocationSelect();
            }
        }
    }
}

// Fit map bounds to markers
function fitBounds(sensors) {
    if (!map || !sensors || sensors.length === 0) return;
    
    const bounds = sensors.map(s => {
        const lat = s.latitude || 27.7172 + (Math.random() - 0.5) * 0.1;
        const lng = s.longitude || 85.3240 + (Math.random() - 0.5) * 0.1;
        return [lat, lng];
    });
    
    if (bounds.length > 0) {
        map.fitBounds(bounds, { padding: [50, 50] });
    }
}

// Update legend
function updateLegend(sensors) {
    const legend = document.getElementById('mapLegend');
    if (!legend) return;
    
    const counts = {
        safe: sensors.filter(s => s.risk_level === 'Safe').length,
        moderate: sensors.filter(s => s.risk_level === 'Moderate').length,
        high: sensors.filter(s => s.risk_level === 'High').length
    };
    
    legend.innerHTML = `
        <div class="legend-title">
            <i class="fas fa-layer-group"></i> Risk Levels
        </div>
        <div class="legend-item">
            <span class="legend-color" style="background: ${riskColors.safe};"></span>
            <span>Safe (${counts.safe})</span>
        </div>
        <div class="legend-item">
            <span class="legend-color" style="background: ${riskColors.moderate};"></span>
            <span>Moderate (${counts.moderate})</span>
        </div>
        <div class="legend-item">
            <span class="legend-color" style="background: ${riskColors.high};"></span>
            <span>High (${counts.high})</span>
        </div>
    `;
}

// Refresh map data
function refreshMap() {
    loadMapMarkers();
    showToast('Map data refreshed', 'success');
}

// Get user's current location using Geolocation API
function getUserLocation() {
    if (!navigator.geolocation) {
        showToast('Geolocation is not supported by your browser', 'error');
        return;
    }
    
    const options = {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 0
    };
    
    navigator.geolocation.getCurrentPosition(
        (position) => {
            const lat = position.coords.latitude;
            const lng = position.coords.longitude;
            const accuracy = position.coords.accuracy;
            
            console.log(`User location: ${lat}, ${lng} (accuracy: ${accuracy}m)`);
            
            // Send location to server
            sendUserLocation(lat, lng, accuracy);
            
            // Display on map
            displayUserLocation(lat, lng, accuracy);
            
            // Get nearby risk assessment
            getNearbyRisk(lat, lng);
        },
        (error) => {
            let errorMsg = 'Unable to get location';
            switch(error.code) {
                case error.PERMISSION_DENIED:
                    errorMsg = 'Location permission denied. Please enable location access.';
                    break;
                case error.POSITION_UNAVAILABLE:
                    errorMsg = 'Location information unavailable.';
                    break;
                case error.TIMEOUT:
                    errorMsg = 'Location request timed out.';
                    break;
            }
            showToast(errorMsg, 'error');
            console.error('Geolocation error:', error);
        },
        options
    );
}

// Send user location to server
async function sendUserLocation(lat, lng, accuracy) {
    try {
        const response = await fetch('/api/user-location', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ lat, lng, accuracy })
        });
        const data = await response.json();
        if (data.ok) {
            console.log('User location saved to server');
        }
    } catch (error) {
        console.error('Error sending location:', error);
    }
}

// Display user location on map
function displayUserLocation(lat, lng, accuracy) {
    if (!map) return;
    
    // Remove existing user marker
    if (userLocationMarker) {
        map.removeLayer(userLocationMarker);
    }
    
    // Create user location marker with pulsing effect
    const userIcon = L.divIcon({
        className: 'user-location-marker',
        html: `
            <div class="user-marker-container">
                <div class="user-marker-pulse"></div>
                <div class="user-marker-dot">
                    <i class="fas fa-crosshairs"></i>
                </div>
            </div>
        `,
        iconSize: [24, 24],
        iconAnchor: [12, 12]
    });
    
    userLocationMarker = L.marker([lat, lng], { icon: userIcon })
        .addTo(map)
        .bindPopup(`
            <div class="user-popup">
                <h4><i class="fas fa-crosshairs"></i> Your Location</h4>
                <p><strong>Lat:</strong> ${lat.toFixed(6)}</p>
                <p><strong>Lng:</strong> ${lng.toFixed(6)}</p>
                <p><strong>Accuracy:</strong> ±${Math.round(accuracy)}m</p>
            </div>
        `, { className: 'user-popup' });
    
    // Center map on user location
    map.setView([lat, lng], 14);
    
    showToast('Your location displayed on map', 'success');
}

// Get nearby risk assessment
async function getNearbyRisk(lat, lng) {
    try {
        const response = await fetch('/api/nearby-risk');
        const data = await response.json();
        
        if (data.ok) {
            const riskInfo = `
                <div class="nearby-risk-popup">
                    <h4>Nearby Risk Assessment</h4>
                    <p><strong>Nearest Location:</strong> ${data.nearest_location.name}</p>
                    <p><strong>Distance:</strong> ${data.nearest_location.distance_km} km</p>
                    <p><strong>Risk Level:</strong> <span class="risk-badge ${data.risk_level.toLowerCase()}">${data.risk_level}</span></p>
                    <p><strong>Probability:</strong> ${data.probability}%</p>
                </div>
            `;
            
            // Show popup on user marker
            if (userLocationMarker) {
                userLocationMarker.bindPopup(riskInfo).openPopup();
            }
        } else if (data.error) {
            showToast(data.error, 'warning');
        }
    } catch (error) {
        console.error('Error getting nearby risk:', error);
    }
}

// Start continuous location tracking
function startLocationTracking() {
    if (!navigator.geolocation) {
        showToast('Geolocation is not supported', 'error');
        return;
    }
    
    if (isTrackingLocation) {
        showToast('Location tracking already active', 'info');
        return;
    }
    
    const options = {
        enableHighAccuracy: true,
        timeout: 30000,
        maximumAge: 60000 // Cache for 1 minute
    };
    
    locationWatchId = navigator.geolocation.watchPosition(
        (position) => {
            const lat = position.coords.latitude;
            const lng = position.coords.longitude;
            const accuracy = position.coords.accuracy;
            
            sendUserLocation(lat, lng, accuracy);
            displayUserLocation(lat, lng, accuracy);
        },
        (error) => {
            console.error('Location tracking error:', error);
        },
        options
    );
    
    isTrackingLocation = true;
    showToast('Real-time location tracking started', 'success');
}

// Stop location tracking
function stopLocationTracking() {
    if (locationWatchId !== null) {
        navigator.geolocation.clearWatch(locationWatchId);
        locationWatchId = null;
        isTrackingLocation = false;
        showToast('Location tracking stopped', 'info');
    }
}

// Initialize on page load
document.addEventListener('DOMContentLoaded', function() {
    // Wait for Leaflet to load
    if (typeof L !== 'undefined') {
        initMap();
    } else {
        // Retry after a short delay
        setTimeout(initMap, 100);
    }
    
    // Add refresh button listener
    const refreshBtn = document.getElementById('refreshMap');
    if (refreshBtn) {
        refreshBtn.addEventListener('click', refreshMap);
    }
    
    // Add location button listener
    const locationBtn = document.getElementById('getLocation');
    if (locationBtn) {
        locationBtn.addEventListener('click', getUserLocation);
    }
    
    // Add track location button listener
    const trackBtn = document.getElementById('trackLocation');
    if (trackBtn) {
        trackBtn.addEventListener('click', function() {
            if (isTrackingLocation) {
                stopLocationTracking();
            } else {
                startLocationTracking();
            }
        });
    }
});