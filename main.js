/**
 * Landslide Risk Prediction System - Main JavaScript
 * Contains shared functionality used across all pages
 */

// API Configuration
const API_BASE = '';

// Toast notification system
function showToast(message, type = 'success') {
    const container = document.getElementById('toastContainer');
    if (!container) return;
    
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    
    const icons = {
        success: 'fa-check-circle',
        error: 'fa-exclamation-circle',
        warning: 'fa-exclamation-triangle',
        info: 'fa-info-circle'
    };
    
    toast.innerHTML = `
        <span class="toast-icon"><i class="fas ${icons[type] || icons.info}"></i></span>
        <span class="toast-message">${message}</span>
    `;
    
    container.appendChild(toast);
    
    // Auto remove after 4 seconds
    setTimeout(() => {
        toast.style.animation = 'slideInRight 0.3s ease-out reverse';
        setTimeout(() => toast.remove(), 300);
    }, 4000);
}

// Toggle sidebar on mobile
function toggleSidebar() {
    const sidebar = document.getElementById('sidebar');
    const overlay = document.querySelector('.overlay');
    
    if (sidebar && overlay) {
        sidebar.classList.toggle('open');
        overlay.classList.toggle('active');
    }
}

// Format date/time
function formatDate(dateString) {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric'
    });
}

function formatDateTime(dateString) {
    const date = new Date(dateString);
    return date.toLocaleString('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
    });
}

// Get risk level class
function getRiskClass(riskLevel) {
    const risk = riskLevel.toLowerCase();
    if (risk === 'safe') return 'safe';
    if (risk === 'moderate') return 'moderate';
    if (risk === 'high') return 'high';
    return 'safe';
}

// Get risk color
function getRiskColor(riskLevel) {
    const risk = riskLevel.toLowerCase();
    if (risk === 'safe') return 'var(--safe)';
    if (risk === 'moderate') return 'var(--moderate)';
    if (risk === 'high') return 'var(--high)';
    return 'var(--safe)';
}

// Debounce function
function debounce(func, wait) {
    let timeout;
    return function executedFunction(...args) {
        const later = () => {
            clearTimeout(timeout);
            func(...args);
        };
        clearTimeout(timeout);
        timeout = setTimeout(later, wait);
    };
}

// Loading spinner
function createSpinner(size = 'md') {
    const spinner = document.createElement('div');
    spinner.className = `spinner ${size}`;
    return spinner;
}

// API fetch wrapper
async function apiFetch(url, options = {}) {
    try {
        const response = await fetch(url, {
            ...options,
            headers: {
                'Content-Type': 'application/json',
                ...options.headers
            }
        });
        
        const data = await response.json();
        
        if (!response.ok) {
            throw new Error(data.error || 'Request failed');
        }
        
        return data;
    } catch (error) {
        console.error('API Error:', error);
        throw error;
    }
}

// Initialize common functionality
document.addEventListener('DOMContentLoaded', function() {
    // Close sidebar when clicking outside on mobile
    document.addEventListener('click', function(e) {
        const sidebar = document.getElementById('sidebar');
        const overlay = document.querySelector('.overlay');
        const menuToggle = document.querySelector('.menu-toggle');
        
        if (window.innerWidth <= 992 && 
            sidebar && 
            sidebar.classList.contains('open') &&
            !sidebar.contains(e.target) &&
            !menuToggle?.contains(e.target)) {
            toggleSidebar();
        }
    });
    
    // Handle window resize
    window.addEventListener('resize', debounce(function() {
        const sidebar = document.getElementById('sidebar');
        const overlay = document.querySelector('.overlay');
        
        if (window.innerWidth > 992 && sidebar) {
            sidebar.classList.remove('open');
            if (overlay) overlay.classList.remove('active');
        }
    }, 250));
});

// Interactive Elements Enhancement
class InteractiveUI {
    constructor() {
        this.init();
    }

    init() {
        this.addCardInteractions();
        this.addFormEnhancements();
        this.addProgressAnimations();
        this.addTooltipSupport();
        this.addKeyboardShortcuts();
        this.addDatabaseLoadingStates();
    }

    addCardInteractions() {
        // Add hover effects to cards
        document.querySelectorAll('.card, .stat-card').forEach(card => {
            card.addEventListener('mouseenter', () => {
                card.style.transform = 'translateY(-8px) scale(1.02)';
            });
            
            card.addEventListener('mouseleave', () => {
                card.style.transform = 'translateY(0) scale(1)';
            });

            // Add click ripple effect
            card.addEventListener('click', (e) => {
                this.createRipple(e, card);
            });
        });
    }

    addFormEnhancements() {
        // Enhanced input interactions
        document.querySelectorAll('.form-input').forEach(input => {
            // Add floating labels
            const label = input.previousElementSibling;
            if (label && label.tagName === 'LABEL') {
                input.addEventListener('focus', () => {
                    label.style.transform = 'translateY(-25px) scale(0.85)';
                    label.style.color = 'var(--primary)';
                });
                
                input.addEventListener('blur', () => {
                    if (!input.value) {
                        label.style.transform = 'translateY(0) scale(1)';
                        label.style.color = 'var(--text-secondary)';
                    }
                });
            }

            // Add real-time validation
            input.addEventListener('input', debounce((e) => {
                this.validateInput(e.target);
            }, 300));
        });
    }

    addProgressAnimations() {
        // Animate progress bars on scroll
        const observer = new IntersectionObserver((entries) => {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    const progressFill = entry.target.querySelector('.progress-fill');
                    if (progressFill) {
                        const width = progressFill.style.width || '0%';
                        progressFill.style.width = '0%';
                        setTimeout(() => {
                            progressFill.style.width = width;
                        }, 100);
                    }
                }
            });
        });

        document.querySelectorAll('.progress-bar').forEach(bar => {
            observer.observe(bar);
        });
    }

    addTooltipSupport() {
        document.querySelectorAll('[data-tooltip]').forEach(element => {
            element.classList.add('tooltip');
        });
    }

    addKeyboardShortcuts() {
        document.addEventListener('keydown', (e) => {
            // Ctrl/Cmd + K for search
            if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
                e.preventDefault();
                this.focusSearch();
            }
            
            // ESC to close modals
            if (e.key === 'Escape') {
                this.closeAllModals();
            }
            
            // Ctrl/Cmd + / for help
            if ((e.ctrlKey || e.metaKey) && e.key === '/') {
                e.preventDefault();
                this.showHelp();
            }
        });
    }

    addDatabaseLoadingStates() {
        // Add loading states to database operations
        const originalFetch = window.fetch;
        window.fetch = async (...args) => {
            const url = args[0];
            if (typeof url === 'string' && url.includes('/api/')) {
                this.showDatabaseLoading();
            }
            
            try {
                const response = await originalFetch(...args);
                this.hideDatabaseLoading();
                return response;
            } catch (error) {
                this.hideDatabaseLoading();
                throw error;
            }
        };
    }

    createRipple(event, element) {
        const ripple = document.createElement('span');
        const rect = element.getBoundingClientRect();
        const size = Math.max(rect.width, rect.height);
        const x = event.clientX - rect.left - size / 2;
        const y = event.clientY - rect.top - size / 2;

        ripple.style.cssText = `
            position: absolute;
            width: ${size}px;
            height: ${size}px;
            border-radius: 50%;
            background: rgba(255, 255, 255, 0.3);
            left: ${x}px;
            top: ${y}px;
            pointer-events: none;
            transform: scale(0);
            animation: ripple 0.6s ease-out;
        `;

        element.style.position = 'relative';
        element.style.overflow = 'hidden';
        element.appendChild(ripple);

        setTimeout(() => ripple.remove(), 600);
    }

    validateInput(input) {
        const value = input.value.trim();
        const type = input.type || input.dataset.type;
        let isValid = true;
        let message = '';

        // Basic validation rules
        if (input.required && !value) {
            isValid = false;
            message = 'This field is required';
        } else if (type === 'email' && value && !this.isValidEmail(value)) {
            isValid = false;
            message = 'Please enter a valid email address';
        } else if (type === 'number' && value && !this.isValidNumber(value)) {
            isValid = false;
            message = 'Please enter a valid number';
        }

        this.updateInputValidation(input, isValid, message);
    }

    updateInputValidation(input, isValid, message) {
        // Remove existing validation states
        input.classList.remove('valid', 'invalid');
        
        // Remove existing error message
        const existingError = input.parentNode.querySelector('.error-message');
        if (existingError) existingError.remove();

        if (isValid) {
            input.classList.add('valid');
            input.style.borderColor = 'var(--safe)';
        } else {
            input.classList.add('invalid');
            input.style.borderColor = 'var(--high)';
            
            // Add error message
            const errorDiv = document.createElement('div');
            errorDiv.className = 'error-message';
            errorDiv.style.cssText = `
                color: var(--high);
                font-size: 0.8rem;
                margin-top: 4px;
            `;
            errorDiv.textContent = message;
            input.parentNode.appendChild(errorDiv);
        }
    }

    isValidEmail(email) {
        return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
    }

    isValidNumber(value) {
        return !isNaN(parseFloat(value)) && isFinite(value);
    }

    focusSearch() {
        const searchInput = document.querySelector('.search-input');
        if (searchInput) {
            searchInput.focus();
            searchInput.select();
        }
    }

    closeAllModals() {
        document.querySelectorAll('.modal.active').forEach(modal => {
            modal.classList.remove('active');
        });
    }

    showHelp() {
        showToast('Keyboard Shortcuts: Ctrl+K (Search), ESC (Close Modal), Ctrl+/ (Help)', 'info');
    }

    showDatabaseLoading() {
        const loader = document.createElement('div');
        loader.id = 'db-loader';
        loader.className = 'db-loading-overlay';
        loader.innerHTML = `
            <div class="loading-spinner"></div>
            <div style="color: white; margin-top: 10px;">Loading data...</div>
        `;
        loader.style.cssText = `
            position: fixed;
            top: 0;
            left: 0;
            width: 100%;
            height: 100%;
            background: rgba(0, 0, 0, 0.8);
            display: flex;
            flex-direction: column;
            align-items: center;
            justify-content: center;
            z-index: 9999;
        `;
        document.body.appendChild(loader);
    }

    hideDatabaseLoading() {
        const loader = document.getElementById('db-loader');
        if (loader) loader.remove();
    }
}

// Real-time Data Updates
class RealTimeUpdater {
    constructor() {
        this.updateInterval = 30000; // 30 seconds
        this.isUpdating = false;
        this.init();
    }

    init() {
        this.startRealTimeUpdates();
        this.addWebSocketSupport();
    }

    startRealTimeUpdates() {
        setInterval(() => {
            if (!this.isUpdating && !document.hidden) {
                this.updateSensorData();
                this.updateWarnings();
            }
        }, this.updateInterval);
    }

    async updateSensorData() {
        try {
            this.isUpdating = true;
            const response = await apiFetch('/api/sensor-data');
            if (response.ok) {
                this.updateSensorDisplay(response.sensors);
            }
        } catch (error) {
            console.error('Failed to update sensor data:', error);
        } finally {
            this.isUpdating = false;
        }
    }

    async updateWarnings() {
        try {
            const response = await apiFetch('/api/warning-log');
            if (response.ok) {
                this.updateWarningDisplay(response.warnings);
            }
        } catch (error) {
            console.error('Failed to update warnings:', error);
        }
    }

    updateSensorDisplay(sensors) {
        const container = document.getElementById('sensor-grid');
        if (!container) return;

        sensors.forEach(sensor => {
            const card = document.querySelector(`[data-location="${sensor.name}"]`);
            if (card) {
                this.animateValue(card.querySelector('.rainfall-value'), sensor.rainfall);
                this.animateValue(card.querySelector('.moisture-value'), sensor.soil_moisture);
                this.updateRiskIndicator(card, sensor.risk_level, sensor.probability);
            }
        });
    }

    updateWarningDisplay(warnings) {
        const container = document.getElementById('warning-list');
        if (!container) return;

        // Add new warnings with animation
        warnings.forEach(warning => {
            if (!document.querySelector(`[data-warning-id="${warning.time}"]`)) {
                const warningElement = this.createWarningElement(warning);
                container.insertBefore(warningElement, container.firstChild);
            }
        });
    }

    animateValue(element, newValue) {
        if (!element) return;
        
        const currentValue = parseFloat(element.textContent) || 0;
        const difference = newValue - currentValue;
        const duration = 1000;
        const steps = 30;
        const stepValue = difference / steps;
        let currentStep = 0;

        const interval = setInterval(() => {
            currentStep++;
            const value = currentValue + (stepValue * currentStep);
            element.textContent = value.toFixed(1);
            
            if (currentStep >= steps) {
                clearInterval(interval);
                element.textContent = newValue.toFixed(1);
            }
        }, duration / steps);
    }

    updateRiskIndicator(card, riskLevel, probability) {
        const indicator = card.querySelector('.risk-indicator');
        if (indicator) {
            indicator.className = `risk-indicator risk-${riskLevel.toLowerCase()}`;
            indicator.innerHTML = `
                <i class="fas fa-exclamation-triangle"></i>
                <span>${riskLevel} (${probability}%)</span>
            `;
        }
    }

    createWarningElement(warning) {
        const element = document.createElement('div');
        element.className = 'warning-item slide-in';
        element.dataset.warningId = warning.time;
        element.innerHTML = `
            <div class="warning-header">
                <i class="fas fa-exclamation-triangle"></i>
                <span class="warning-location">${warning.location}</span>
                <span class="warning-time">${formatDateTime(warning.time)}</span>
            </div>
            <div class="warning-details">
                Risk Level: ${warning.risk_level} (${warning.probability}%)
            </div>
        `;
        return element;
    }

    addWebSocketSupport() {
        // WebSocket support for real-time updates (if available)
        if (typeof WebSocket !== 'undefined') {
            try {
                const ws = new WebSocket(`ws://${window.location.host}/ws`);
                ws.onmessage = (event) => {
                    const data = JSON.parse(event.data);
                    this.handleWebSocketMessage(data);
                };
            } catch (error) {
                console.log('WebSocket not available, falling back to polling');
            }
        }
    }

    handleWebSocketMessage(data) {
        switch (data.type) {
            case 'sensor_update':
                this.updateSensorDisplay(data.sensors);
                break;
            case 'warning':
                this.showRealtimeWarning(data.warning);
                break;
            case 'prediction_complete':
                this.handlePredictionComplete(data.result);
                break;
        }
    }

    showRealtimeWarning(warning) {
        showToast(`⚠️ ${warning.location}: ${warning.risk_level} risk (${warning.probability}%)`, 'warning');
        
        // Add visual alert
        const alertElement = document.createElement('div');
        alertElement.className = 'realtime-alert pulse';
        alertElement.innerHTML = `
            <i class="fas fa-bell"></i>
            <span>${warning.location} - ${warning.risk_level}</span>
        `;
        alertElement.style.cssText = `
            position: fixed;
            top: 20px;
            right: 20px;
            background: var(--high);
            color: white;
            padding: 12px 20px;
            border-radius: var(--radius-sm);
            z-index: 1001;
            animation: slideInRight 0.3s ease-out;
        `;
        
        document.body.appendChild(alertElement);
        setTimeout(() => alertElement.remove(), 5000);
    }

    handlePredictionComplete(result) {
        // Update prediction results with animation
        const resultCard = document.querySelector('.predict-result-card');
        if (resultCard) {
            resultCard.classList.add('slide-in');
            this.animatePredictionResult(result);
        }
    }

    animatePredictionResult(result) {
        const probabilityElement = document.querySelector('.probability-value');
        const riskElement = document.querySelector('.risk-level');
        
        if (probabilityElement) {
            this.animateValue(probabilityElement, result.probability);
        }
        
        if (riskElement) {
            riskElement.textContent = result.risk_level;
            riskElement.className = `risk-indicator risk-${result.risk_level.toLowerCase()}`;
        }
    }
}

// Initialize interactive features
document.addEventListener('DOMContentLoaded', function() {
    // Initialize existing functionality
    // Close sidebar when clicking outside on mobile
    document.addEventListener('click', function(e) {
        const sidebar = document.getElementById('sidebar');
        const overlay = document.querySelector('.overlay');
        const menuToggle = document.querySelector('.menu-toggle');
        
        if (window.innerWidth <= 992 && 
            sidebar && 
            sidebar.classList.contains('open') &&
            !sidebar.contains(e.target) &&
            !menuToggle?.contains(e.target)) {
            toggleSidebar();
        }
    });
    
    // Handle window resize
    window.addEventListener('resize', debounce(function() {
        const sidebar = document.getElementById('sidebar');
        const overlay = document.querySelector('.overlay');
        
        if (window.innerWidth > 992 && sidebar) {
            sidebar.classList.remove('open');
            if (overlay) overlay.classList.remove('active');
        }
    }, 250));

    // Initialize new interactive features
    window.interactiveUI = new InteractiveUI();
    window.realTimeUpdater = new RealTimeUpdater();
});

// Add CSS for ripple effect
const style = document.createElement('style');
style.textContent = `
    @keyframes ripple {
        to {
            transform: scale(4);
            opacity: 0;
        }
    }
    
    .realtime-alert {
        animation: pulse 1s infinite;
    }
    
    .form-input.valid {
        border-color: var(--safe) !important;
        box-shadow: 0 0 0 2px rgba(52, 168, 83, 0.2);
    }
    
    .form-input.invalid {
        border-color: var(--high) !important;
        box-shadow: 0 0 0 2px rgba(234, 67, 53, 0.2);
    }
    
    .warning-item {
        background: var(--bg-card);
        border-left: 4px solid var(--high);
        padding: 12px;
        margin-bottom: 8px;
        border-radius: var(--radius-sm);
    }
    
    .warning-header {
        display: flex;
        align-items: center;
        gap: 8px;
        font-weight: 600;
        margin-bottom: 4px;
    }
    
    .warning-time {
        margin-left: auto;
        font-size: 0.8rem;
        color: var(--text-secondary);
    }
    
    .warning-details {
        font-size: 0.9rem;
        color: var(--text-secondary);
    }
`;
document.head.appendChild(style);

// Export functions for use in other scripts
window.showToast = showToast;
window.toggleSidebar = toggleSidebar;
window.formatDate = formatDate;
window.formatDateTime = formatDateTime;
window.getRiskClass = getRiskClass;
window.getRiskColor = getRiskColor;
window.debounce = debounce;
window.createSpinner = createSpinner;
window.apiFetch = apiFetch;