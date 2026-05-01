/**
 * Prediction JavaScript - Predict page functionality
 * Handles form submission, prediction display, and SMS notifications
 */

// Prediction form elements
const predictionForm = document.getElementById('predictionForm');
const resultContainer = document.getElementById('resultContainer');
const loadingOverlay = document.getElementById('loadingOverlay');

// Slider value displays
const sliders = {
    rainfall: document.getElementById('rainfallValue'),
    soilMoisture: document.getElementById('soilMoistureValue'),
    slope: document.getElementById('slopeValue'),
    vegetation: document.getElementById('vegetationValue'),
    elevation: document.getElementById('elevationValue')
};

// Initialize slider listeners
function initSliders() {
    const sliderInputs = document.querySelectorAll('.slider-input');
    
    sliderInputs.forEach(slider => {
        const id = slider.id;
        const valueDisplay = sliders[id];
        
        if (valueDisplay) {
            // Initial value
            valueDisplay.textContent = slider.value;
            
            // Update on change
            slider.addEventListener('input', function() {
                valueDisplay.textContent = this.value;
            });
        }
    });
}

// Handle location selection from dropdown
async function handleLocationSelect() {
    const locationSelect = document.getElementById('locationSelect');
    const selectedValue = locationSelect.value;
    const locationStatus = document.getElementById('locationStatus');
    
    if (!selectedValue || selectedValue === 'custom') {
        // Clear form for custom input
        if (selectedValue === 'custom') {
            locationStatus.textContent = 'Enter custom location data manually';
            clearForm();
        }
        return;
    }
    
    locationStatus.textContent = `Loading data for ${selectedValue}...`;
    
    try {
        const response = await fetch(`/api/location-data/${encodeURIComponent(selectedValue)}`);
        const data = await response.json();
        
        if (data.ok && data.location) {
            const loc = data.location;
            
            // Fill form with location data
            document.getElementById('rainfall').value = loc.rainfall;
            document.getElementById('temperature').value = loc.temperature;
            document.getElementById('soil_moisture').value = loc.soil_moisture;
            document.getElementById('slope').value = loc.slope;
            document.getElementById('elevation').value = loc.elevation;
            document.getElementById('vegetation').value = loc.vegetation;
            
            // Update sliders
            updateSlider('soilMoisture', loc.soil_moisture);
            updateSlider('slope', loc.slope);
            updateSlider('vegetation', loc.vegetation);
            
            // Update slider input elements
            const soilSlider = document.getElementById('soilMoistureSlider');
            const slopeSlider = document.getElementById('slopeSlider');
            const vegSlider = document.getElementById('vegetationSlider');
            if (soilSlider) soilSlider.value = loc.soil_moisture;
            if (slopeSlider) slopeSlider.value = loc.slope;
            if (vegSlider) vegSlider.value = loc.vegetation;
            
            locationStatus.innerHTML = `<i class="fas fa-check-circle" style="color: var(--safe);"></i> Loaded: ${loc.name} (Risk: ${loc.risk_level}, ${loc.probability}%)`;
            
            // Auto-predict if desired
            // document.getElementById('predictForm').dispatchEvent(new Event('submit'));
        } else {
            locationStatus.textContent = data.error || 'Failed to load location data';
        }
    } catch (error) {
        console.error('Error loading location:', error);
        locationStatus.textContent = 'Error loading location data';
    }
}

// Clear form fields
function clearForm() {
    document.getElementById('rainfall').value = '';
    document.getElementById('temperature').value = '';
    document.getElementById('soil_moisture').value = '';
    document.getElementById('slope').value = '';
    document.getElementById('elevation').value = '';
    document.getElementById('vegetation').value = '';
    
    // Reset sliders
    updateSlider('soilMoisture', 50);
    updateSlider('slope', 30);
    updateSlider('vegetation', 0.5);
}

// Update slider display value
function updateSlider(name, value) {
    const valueElement = document.getElementById(name + 'Value');
    if (valueElement) {
        if (name === 'vegetation') {
            valueElement.textContent = parseFloat(value).toFixed(2);
        } else if (name === 'slope') {
            valueElement.textContent = value + '°';
        } else if (name === 'soilMoisture') {
            valueElement.textContent = value + '%';
        } else {
            valueElement.textContent = value;
        }
    }
}

// Handle form submission
async function handlePrediction(event) {
    event.preventDefault();
    
    // Get form values
    const formData = {
        rainfall: parseFloat(document.getElementById('rainfall').value),
        soil_moisture: parseFloat(document.getElementById('soilMoisture').value),
        slope: parseFloat(document.getElementById('slope').value),
        vegetation: parseFloat(document.getElementById('vegetation').value),
        elevation: parseFloat(document.getElementById('elevation').value)
    };
    
    // Show loading
    showLoading();
    
    try {
        const response = await fetch('/api/predict', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(formData)
        });
        
        const data = await response.json();
        
        if (data.ok) {
            displayResult(data);
            
            // Show SMS notification if high risk
            if (data.risk_level === 'High') {
                showHighRiskAlert(data);
            }
        } else {
            showToast(data.error || 'Prediction failed', 'error');
        }
    } catch (error) {
        console.error('Prediction error:', error);
        showToast('Connection error. Please try again.', 'error');
    } finally {
        hideLoading();
    }
}

// Display prediction result
function displayResult(data) {
    const container = document.getElementById('resultContainer');
    if (!container) return;
    
    const riskClass = data.risk_level.toLowerCase();
    const riskColor = getRiskColor(data.risk_level);
    
    const riskDescriptions = {
        'Safe': 'Low probability of landslide. Continue monitoring conditions.',
        'Moderate': 'Moderate probability of landslide. Stay alert and monitor updates.',
        'High': 'High probability of landslide! Take immediate precautions.'
    };
    
    container.innerHTML = `
        <div class="result-circle ${riskClass}">
            <div class="result-value">${data.probability}%</div>
            <div class="result-label">Risk Probability</div>
        </div>
        
        <div class="result-details">
            <div class="result-risk">
                <span class="risk-badge ${riskClass}">${data.risk_level}</span>
            </div>
            
            <p class="result-description">${riskDescriptions[data.risk_level]}</p>
            
            <div class="result-factors">
                <h4>Key Risk Factors:</h4>
                <ul>
                    <li>Rainfall: ${data.rainfall} mm</li>
                    <li>Soil Moisture: ${data.soil_moisture}%</li>
                    <li>Slope Angle: ${data.slope}°</li>
                    <li>Vegetation Cover: ${data.vegetation}%</li>
                    <li>Elevation: ${data.elevation} m</li>
                </ul>
            </div>
            
            ${data.sms_sent ? `
                <div class="sms-notification">
                    <i class="fas fa-sms"></i>
                    SMS alert sent to your registered number
                </div>
            ` : ''}
        </div>
    `;
    
    container.style.display = 'block';
    container.scrollIntoView({ behavior: 'smooth', block: 'center' });
}

// Show high risk alert
function showHighRiskAlert(data) {
    showToast('⚠️ High landslide risk detected! SMS alert has been sent.', 'warning');
}

// Show loading overlay
function showLoading() {
    const overlay = document.getElementById('loadingOverlay');
    if (overlay) {
        overlay.classList.add('active');
    }
}

// Hide loading overlay
function hideLoading() {
    const overlay = document.getElementById('loadingOverlay');
    if (overlay) {
        overlay.classList.remove('active');
    }
}

// Reset form
function resetForm() {
    const form = document.getElementById('predictionForm');
    if (form) {
        form.reset();
    }
    
    // Reset slider displays
    Object.values(sliders).forEach(display => {
        if (display) {
            display.textContent = '50';
        }
    });
    
    // Hide result
    const container = document.getElementById('resultContainer');
    if (container) {
        container.style.display = 'none';
    }
}

// Initialize on page load
document.addEventListener('DOMContentLoaded', function() {
    initSliders();
    
    const form = document.getElementById('predictionForm');
    if (form) {
        form.addEventListener('submit', handlePrediction);
    }
    
    const resetBtn = document.getElementById('resetBtn');
    if (resetBtn) {
        resetBtn.addEventListener('click', resetForm);
    }
    
    // Check for location passed from map
    loadSelectedLocation();
});

// Load selected location from sessionStorage
function loadSelectedLocation() {
    const selectedLocation = sessionStorage.getItem('selectedLocation');
    if (selectedLocation) {
        sessionStorage.removeItem('selectedLocation');
        
        const locationSelect = document.getElementById('locationSelect');
        if (locationSelect) {
            locationSelect.value = selectedLocation;
            // Trigger the location select handler after a short delay to ensure everything is loaded
            setTimeout(() => {
                if (typeof handleLocationSelect === 'function') {
                    handleLocationSelect();
                }
            }, 100);
        }
    }
}